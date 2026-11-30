import Logo from "@/components/ui/Logo.jsx";

const SidebarBrand = ({ withTagline = true, size = "md", className = "" }) => {
    const large = size === "lg";

    return (
        <div className={["flex min-w-0 items-center", large ? "gap-3" : "gap-2.5", className].join(" ")}>
            <span className={["flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm ring-1 ring-[var(--line)]", large ? "h-12 w-12 rounded-full" : "h-10 w-10 rounded-xl"].join(" ")}>
                <Logo size={large ? 48 : 40} className="h-full w-full object-contain" />
            </span>

            <span className="min-w-0">
                <span className={["block truncate tracking-tight text-[var(--ink)]", large ? "text-[18px] font-bold leading-6" : "text-[16px] font-extrabold leading-5"].join(" ")}>
                    Achan
                </span>

                {withTagline && (
                    <span className={["block truncate text-[12px] font-medium leading-4 text-[var(--muted)]", large ? "mt-0.5" : ""].join(" ")}>
                        Học tiếng Lào
                    </span>
                )}
            </span>
        </div>
    );
};

export default SidebarBrand;
