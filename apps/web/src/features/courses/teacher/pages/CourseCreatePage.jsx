import { BookOpen, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";

import Breadcrumb from "@/components/ui/Breadcrumb.jsx";
import courseApi from "@/features/courses/api.js";
import resizeImageFile from "@/lib/image/resizeImageFile.js";
import formatPrice, { getCoursePricing } from "@/lib/format/formatPrice.js";

const CourseCreatePage = () => {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [price, setPrice] = useState("");
    const [listPrice, setListPrice] = useState("");
    const [durationMonths, setDurationMonths] = useState(3);
    const [thumbnail, setThumbnail] = useState(null);
    const [thumbnailPreview, setThumbnailPreview] = useState("");

    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    const promoPrice =
        price === "" && listPrice !== "" ? listPrice : price;

    const pricing = getCoursePricing({
        price: promoPrice === "" ? 0 : promoPrice,
        listPrice: price === "" ? null : listPrice,
    });

    /*
     * ==========================================
     * CLEANUP PREVIEW URL
     * ==========================================
     */

    useEffect(() => {
        return () => {
            if (thumbnailPreview) {
                URL.revokeObjectURL(thumbnailPreview);
            }
        };
    }, [thumbnailPreview]);

    /*
     * ==========================================
     * THUMBNAIL
     * ==========================================
     */

    const handleThumbnailChange = async (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Vui lòng chọn một file hình ảnh.");
            return;
        }

        const maxSize = 5 * 1024 * 1024;

        if (file.size > maxSize) {
            toast.error("Ảnh không được vượt quá 5MB.");
            return;
        }

        const uploadFile = await resizeImageFile(file);

        if (thumbnailPreview) {
            URL.revokeObjectURL(thumbnailPreview);
        }

        const previewUrl = URL.createObjectURL(uploadFile);

        setThumbnail(uploadFile);
        setThumbnailPreview(previewUrl);
    };

    const handleRemoveThumbnail = () => {
        if (thumbnailPreview) {
            URL.revokeObjectURL(thumbnailPreview);
        }

        setThumbnail(null);
        setThumbnailPreview("");

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    /*
     * ==========================================
     * SUBMIT
     * ==========================================
     */

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (loading) return;

        const nextErrors = {};

        if (!title.trim()) {
            nextErrors.title = "Vui lòng nhập tên khóa học.";
        }

        const parsedPrice = price === "" ? 0 : Number(price);

        if (
            price !== "" &&
            (!Number.isInteger(parsedPrice) || parsedPrice < 0)
        ) {
            nextErrors.price = "Giá khóa học không hợp lệ.";
        }

        if (listPrice !== "") {
            const parsedListPrice = Number(listPrice);

            if (
                !Number.isInteger(parsedListPrice) ||
                parsedListPrice <= 0
            ) {
                nextErrors.listPrice = "Giá gốc không hợp lệ.";
            } else if (
                parsedPrice > 0 &&
                parsedListPrice <= parsedPrice
            ) {
                nextErrors.listPrice =
                    "Giá gốc phải lớn hơn giá khuyến mãi.";
            }
        }

        if (durationMonths !== "") {
            const parsedDuration = Number(durationMonths);

            if (
                !Number.isInteger(parsedDuration) ||
                parsedDuration <= 0
            ) {
                nextErrors.duration =
                    "Thời hạn khóa học không hợp lệ.";
            }
        }

        setErrors(nextErrors);

        if (Object.keys(nextErrors).length > 0) {
            const fieldId = nextErrors.title
                ? "course-title"
                : nextErrors.price
                    ? "course-price"
                    : nextErrors.listPrice
                        ? "course-list-price"
                        : "course-duration";

            const field = document.getElementById(fieldId);

            field?.scrollIntoView({
                block: "center",
                behavior: "smooth",
            });

            field?.focus({ preventScroll: true });

            return;
        }

        try {
            setLoading(true);

            const formData = new FormData();

            formData.append("title", title.trim());

            formData.append(
                "description",
                description.trim()
            );

            if (price !== "") {
                formData.append("price", Number(price));
            }

            if (listPrice !== "") {
                formData.append("listPrice", Number(listPrice));
            }

            if (durationMonths !== "") {
                formData.append(
                    "durationMonths",
                    Number(durationMonths)
                );
            }

            if (thumbnail) {
                formData.append("thumbnail", thumbnail);
            }

            const response =
                await courseApi.createCourse(formData);

            toast.success(
                response.message ||
                "Tạo khóa học thành công."
            );

            navigate("/teacher/courses");
        } catch (error) {
            console.error(error);

            toast.error(
                error?.response?.data?.message ||
                "Không thể tạo khóa học."
            );
        } finally {
            setLoading(false);
        }
    };

    /*
     * ==========================================
     * BACK
     * ==========================================
     */

    const handleBack = () => {
        if (loading) return;

        navigate("/teacher/courses");
    };

    /*
     * ==========================================
     * RENDER
     * ==========================================
     */

    return (
        <div className="min-h-full bg-[var(--bg)] pb-6">
            {/* ==========================================
                Breadcrumb
            ========================================== */}

            <div className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-3">
                <h1 className="sr-only">Tạo khóa học</h1>

                <Breadcrumb
                    items={[
                        {
                            label: "Khóa học",
                            to: "/teacher/courses",
                            icon: BookOpen,
                        },
                        {
                            label: "Tạo khóa học",
                        },
                    ]}
                />
            </div>

            {/* ==========================================
                Content
            ========================================== */}

            <div className="mx-auto w-full max-w-4xl p-2">
                {/* Form */}

                <form
                    onSubmit={handleSubmit}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm"
                >
                    <div className="space-y-4">
                        {/* Title */}

                        <div>
                            <label
                                htmlFor="course-title"
                                className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                            >
                                Tên khóa học
                                <span className="ml-1 text-[var(--danger)]">
                                    *
                                </span>
                            </label>

                            <input
                                id="course-title"
                                aria-invalid={Boolean(errors.title)}
                                aria-describedby={
                                    errors.title
                                        ? "course-title-error"
                                        : undefined
                                }
                                type="text"
                                value={title}
                                onChange={(e) =>
                                    setTitle(e.target.value)
                                }
                                placeholder="Ví dụ: Tiếng Lào giao tiếp cơ bản"
                                disabled={loading}
                                maxLength={150}
                                className="w-full rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--faint)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-[var(--surface-2)]"
                            />

                            {errors.title && (
                                <p
                                    id="course-title-error"
                                    className="mt-1.5 text-xs text-[var(--danger)]"
                                >
                                    {errors.title}
                                </p>
                            )}
                        </div>

                        {/* Description */}

                        <div>
                            <label
                                htmlFor="course-description"
                                className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                            >
                                Mô tả
                            </label>

                            <textarea
                                id="course-description"
                                value={description}
                                onChange={(e) =>
                                    setDescription(
                                        e.target.value
                                    )
                                }
                                placeholder="Giới thiệu ngắn gọn về khóa học..."
                                disabled={loading}
                                rows={5}
                                maxLength={1000}
                                className="w-full resize-none rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--faint)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-[var(--surface-2)]"
                            />
                        </div>

                        {/* ==========================================
                            Pricing & duration
                        ========================================== */}

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            {/* Original price */}

                            <div>
                                <label
                                    htmlFor="course-list-price"
                                    className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                                >
                                    Giá gốc
                                </label>

                                <div className="relative">
                                    <input
                                        id="course-list-price"
                                        aria-invalid={Boolean(
                                            errors.listPrice
                                        )}
                                        aria-describedby={
                                            errors.listPrice
                                                ? "course-list-price-error"
                                                : undefined
                                        }
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={listPrice}
                                        onChange={(e) =>
                                            setListPrice(
                                                e.target.value
                                            )
                                        }
                                        placeholder="Ví dụ: 599"
                                        disabled={loading}
                                        className="w-full rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3 pr-16 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--faint)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-[var(--surface-2)]"
                                    />

                                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--faint)]">
                                        nghìn
                                    </span>
                                </div>

                                <p className="mt-1.5 text-xs text-[var(--faint)]">
                                    Giá trước khi giảm. Để trống
                                    nếu không khuyến mãi.
                                </p>

                                {errors.listPrice && (
                                    <p
                                        id="course-list-price-error"
                                        className="mt-1 text-xs text-[var(--danger)]"
                                    >
                                        {errors.listPrice}
                                    </p>
                                )}
                            </div>

                            {/* Promo price */}

                            <div>
                                <label
                                    htmlFor="course-price"
                                    className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                                >
                                    Giá khuyến mãi
                                </label>

                                <div className="relative">
                                    <input
                                        id="course-price"
                                        aria-invalid={Boolean(errors.price)}
                                        aria-describedby={
                                            errors.price
                                                ? "course-price-error"
                                                : undefined
                                        }
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={price}
                                        onChange={(e) =>
                                            setPrice(
                                                e.target.value
                                            )
                                        }
                                        placeholder="0"
                                        disabled={loading}
                                        className="w-full rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3 pr-16 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--faint)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-[var(--surface-2)]"
                                    />

                                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--faint)]">
                                        nghìn
                                    </span>
                                </div>

                                <p className="mt-1.5 text-xs text-[var(--faint)]">
                                    Giá khách thực trả. Nhập 0 nếu
                                    khóa học miễn phí.
                                </p>

                                {errors.price && (
                                    <p
                                        id="course-price-error"
                                        className="mt-1 text-xs text-[var(--danger)]"
                                    >
                                        {errors.price}
                                    </p>
                                )}
                            </div>

                            {/* Duration */}

                            <div>
                                <label
                                    htmlFor="course-duration"
                                    className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                                >
                                    Thời hạn khóa học
                                </label>

                                <div className="relative">
                                    <input
                                        id="course-duration"
                                        aria-invalid={Boolean(
                                            errors.duration
                                        )}
                                        aria-describedby={
                                            errors.duration
                                                ? "course-duration-error"
                                                : undefined
                                        }
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={durationMonths}
                                        onChange={(e) =>
                                            setDurationMonths(
                                                e.target.value
                                            )
                                        }
                                        placeholder="Ví dụ: 3"
                                        disabled={loading}
                                        className="w-full rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3 pr-16 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--faint)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-[var(--surface-2)]"
                                    />

                                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--faint)]">
                                        tháng
                                    </span>
                                </div>

                                <p className="mt-1.5 text-xs text-[var(--faint)]">
                                    Có thể để trống nếu không
                                    giới hạn thời hạn.
                                </p>

                                {errors.duration && (
                                    <p
                                        id="course-duration-error"
                                        className="mt-1 text-xs text-[var(--danger)]"
                                    >
                                        {errors.duration}
                                    </p>
                                )}
                            </div>

                            {/* Preview */}

                            <div className="flex flex-col justify-center rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface-3)] px-4 py-3">
                                <span className="text-xs font-medium text-[var(--faint)]">
                                    Học viên sẽ thấy
                                </span>

                                <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                                    {promoPrice === "" ? (
                                        <span className="text-sm text-[var(--muted)]">
                                            Chưa nhập giá
                                        </span>
                                    ) : pricing.isFree ? (
                                        <span className="text-sm font-semibold text-[var(--success)]">
                                            Miễn phí
                                        </span>
                                    ) : (
                                        <>
                                            <span className="text-sm font-semibold text-[var(--brand-text)]">
                                                {formatPrice(
                                                    pricing.price
                                                )}
                                            </span>

                                            {pricing.hasDiscount && (
                                                <>
                                                    <span className="text-xs text-[var(--faint)] line-through">
                                                        {formatPrice(
                                                            pricing.listPrice
                                                        )}
                                                    </span>

                                                    <span className="rounded-full bg-[var(--danger)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                                        -
                                                        {
                                                            pricing.discountPercent
                                                        }
                                                        %
                                                    </span>
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* ==========================================
                            Thumbnail
                        ========================================== */}

                        <div>
                            <label
                                htmlFor="course-thumbnail"
                                className="mb-2 block text-sm font-semibold text-[var(--ink-2)]"
                            >
                                Ảnh khóa học
                            </label>

                            <input
                                id="course-thumbnail"
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleThumbnailChange}
                                disabled={loading}
                                className="hidden"
                            />

                            {thumbnailPreview ? (
                                <div className="relative overflow-hidden rounded-2xl border border-[var(--line)]">
                                    <img
                                        src={thumbnailPreview}
                                        alt="Xem trước ảnh khóa học"
                                        className="aspect-video w-full object-cover"
                                    />

                                    <button
                                        type="button"
                                        onClick={
                                            handleRemoveThumbnail
                                        }
                                        disabled={loading}
                                        className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-black/80 disabled:cursor-not-allowed"
                                    >
                                        Xóa ảnh
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() =>
                                        fileInputRef.current?.click()
                                    }
                                    disabled={loading}
                                    className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--surface-3)] text-[var(--faint)] transition hover:border-[var(--brand)]/50 hover:bg-[var(--brand-solid)]/5 hover:text-[var(--brand-text)] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <ImagePlus size={32} />

                                    <span className="mt-2 text-sm font-medium">
                                        Chọn ảnh khóa học
                                    </span>

                                    <span className="mt-1 text-xs">
                                        PNG, JPG hoặc WEBP · tối đa
                                        5MB
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ==========================================
                        Actions
                    ========================================== */}

                    <div className="mt-8 flex items-center justify-end gap-3 border-t border-[var(--line)] pt-6">
                        <button
                            type="button"
                            onClick={handleBack}
                            disabled={loading}
                            className="
            rounded-full
            border border-[var(--line)]
            bg-[var(--surface)]
            px-5 py-2.5
            text-sm font-semibold
            text-[var(--muted)]
            transition
            hover:border-[var(--brand)]/30
            hover:bg-[var(--surface-3)]
            hover:text-[var(--brand-text)]
            focus:outline-none
            focus:ring-2
            focus:ring-[var(--brand)]/20
            disabled:cursor-not-allowed
            disabled:opacity-60
        "
                        >
                            Hủy
                        </button>

                        <button
                            type="submit"
                            disabled={loading}
                            className="
            rounded-full
            bg-[var(--brand-solid)]
            px-5 py-2.5
            text-sm font-semibold
            text-white
            shadow-sm
            transition
            hover:bg-[var(--brand-solid)]
            hover:shadow-md
            focus:outline-none
            focus:ring-2
            focus:ring-[var(--brand)]/30
            disabled:cursor-not-allowed
            disabled:opacity-60
            disabled:shadow-none
        "
                        >
                            {loading ? "Đang tạo..." : "Tạo khóa học"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CourseCreatePage;
