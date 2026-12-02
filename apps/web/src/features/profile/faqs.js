export const faqGroups = [
    {
        id: "enrollment",
        title: "Đăng ký và quyền truy cập khóa học",
        items: [
            {
                id: "register-course",
                question: "Làm sao để đăng ký một khóa học?",
                answer: "Vào Khám phá, chọn khóa học rồi nhấn Đăng ký học. Sau khi giáo viên duyệt, khóa học sẽ xuất hiện trong mục Học tập.",
            },
            {
                id: "pending-enrollment",
                question: "Tôi đã đăng ký, vì sao chưa vào học được?",
                answer: "Yêu cầu đăng ký cần được giáo viên duyệt trước khi bạn có thể học đầy đủ nội dung. Nếu cần hỏi về yêu cầu đang chờ, hãy liên hệ giáo viên phụ trách.",
            },
            {
                id: "cancel-enrollment",
                question: "Tôi có thể hủy yêu cầu đăng ký không?",
                answer: "Có. Khi yêu cầu còn đang chờ duyệt, mở lại khóa học trong Khám phá và nhấn Hủy đăng ký.",
            },
            {
                id: "rejected-enrollment",
                question: "Yêu cầu đăng ký bị từ chối thì phải làm gì?",
                answer: "Bạn có thể liên hệ giáo viên để hỏi thêm thông tin. Khi khóa học còn mở đăng ký, bạn có thể nhấn Đăng ký lại.",
            },
            {
                id: "expired-course",
                question: "Khóa học hết hạn thì làm sao để học tiếp?",
                answer: "Khóa học hết hạn được hiển thị trong phần Đã hết hạn của mục Học tập. Hãy liên hệ giáo viên phụ trách để được hỗ trợ gia hạn.",
            },
            {
                id: "closed-course",
                question: "Vì sao khóa học hiển thị “Tạm khóa” hoặc “Tạm đóng”?",
                answer: "Khóa học đang được giáo viên tạm dừng truy cập. Hãy liên hệ giáo viên để biết khi nào có thể tiếp tục học.",
            },
        ],
    },
    {
        id: "learning",
        title: "Học bài và sử dụng học liệu",
        items: [
            {
                id: "start-learning",
                question: "Tôi bắt đầu hoặc tiếp tục học ở đâu?",
                answer: "Vào Học tập, chọn khóa học rồi nhấn Bắt đầu hoặc Tiếp tục. Trong trang học, bạn có thể chọn bài từ danh sách bài học.",
            },
            {
                id: "preview-lesson",
                question: "Tôi có thể học thử trước khi đăng ký không?",
                answer: "Bạn có thể xem trước những bài được giáo viên đặt là Miễn phí trong trang chi tiết khóa học ở mục Khám phá.",
            },
            {
                id: "resume-video",
                question: "Lần sau mở lại video, tôi có được xem tiếp chỗ đang dở không?",
                answer: "Hệ thống có lưu vị trí video để tiếp tục khi bạn mở lại bài. Vị trí khôi phục phụ thuộc vào lần lưu gần nhất.",
            },
            {
                id: "learning-materials",
                question: "Tôi xem từ vựng và tải tài liệu ở đâu?",
                answer: "Trên điện thoại, mở các mục Từ vựng và Tài liệu bên dưới video. Nếu danh sách trống, bài học chưa có nội dung tương ứng do giáo viên cung cấp.",
            },
        ],
    },
    {
        id: "quizzes",
        title: "Bài ôn tập",
        items: [
            {
                id: "start-quiz",
                question: "Làm sao để làm bài ôn tập?",
                answer: "Mở bài học rồi chọn Ôn tập, trả lời các câu hỏi và nhấn Nộp bài. Mục này xuất hiện khi bài học có đề ôn tập.",
            },
            {
                id: "quiz-answers",
                question: "Tôi có thể xem đáp án sau khi nộp bài không?",
                answer: "Có. Phần kết quả hiển thị điểm, số câu đúng và đáp án của từng câu. Lời giải sẽ xuất hiện nếu giáo viên đã cung cấp.",
            },
            {
                id: "retry-quiz",
                question: "Chưa đạt điểm yêu cầu, tôi có được làm lại không?",
                answer: "Có. Nhấn Làm lại trong phần kết quả hoặc mở lại mục Ôn tập của bài học. Điểm yêu cầu được hiển thị trong thông tin bài ôn tập.",
            },
        ],
    },
    {
        id: "progress",
        title: "Tiến độ và chứng nhận",
        items: [
            {
                id: "lesson-completion",
                question: "Khi nào một bài học được tính là hoàn thành?",
                answer: "Bài có video cần được ghi nhận đã xem ít nhất 90% thời lượng. Nếu giáo viên yêu cầu đạt bài ôn tập, bạn cần đạt thêm mức điểm quy định. Bài không có video và không bắt buộc ôn tập được ghi nhận sau khi mở đọc ít nhất 10 giây.",
            },
            {
                id: "incomplete-lesson",
                question: "Tôi đã xem video, vì sao bài học vẫn chưa hoàn thành?",
                answer: "Kiểm tra xem tiến độ video đã đạt 90% chưa và bài có yêu cầu đạt ôn tập không. Nếu đã đủ điều kiện, hãy kiểm tra kết nối rồi mở lại bài; liên hệ hỗ trợ nếu trạng thái vẫn chưa cập nhật.",
            },
            {
                id: "study-streak",
                question: "Tôi xem tiến độ và chuỗi ngày học ở đâu?",
                answer: "Vào Học tập để xem phần Tiến độ của tôi. Một ngày được tính vào chuỗi khi bạn hoàn thành một bài, nộp bài ôn tập hoặc tích lũy ít nhất một phút học được hệ thống ghi nhận. Ngày học được tính theo giờ Việt Nam.",
            },
            {
                id: "course-certificate",
                question: "Làm sao để nhận chứng nhận hoàn thành khóa học?",
                answer: "Hoàn thành toàn bộ bài học trong khóa rồi chọn Nhận chứng nhận ở thông báo hoàn thành. Bạn cũng có thể mở lại chứng nhận từ thẻ khóa học khi đủ điều kiện.",
            },
        ],
    },
    {
        id: "account",
        title: "Tài khoản và hồ sơ",
        items: [
            {
                id: "forgot-password",
                question: "Tôi quên mật khẩu thì phải làm gì?",
                answer: "Liên hệ giáo viên phụ trách hoặc người hỗ trợ ở cuối trang để được hướng dẫn khôi phục quyền truy cập tài khoản.",
            },
            {
                id: "change-password",
                question: "Tôi muốn đổi mật khẩu thì làm thế nào?",
                answer: "Vào Hồ sơ → Đổi mật khẩu, nhập mật khẩu hiện tại, mật khẩu mới và xác nhận. Mật khẩu mới không được rỗng hoặc chứa dấu cách, và phải khác mật khẩu hiện tại.",
            },
            {
                id: "edit-profile",
                question: "Làm sao để đổi tên và ảnh đại diện?",
                answer: "Vào Hồ sơ → Thông tin cá nhân, cập nhật tên hoặc chọn ảnh đại diện có sẵn rồi lưu thay đổi.",
            },
            {
                id: "change-email",
                question: "Tôi có thể tự đổi email đăng nhập không?",
                answer: "Hiện bạn chưa thể tự sửa email trong trang thông tin cá nhân. Nếu email bị sai hoặc cần thay đổi, hãy liên hệ người hỗ trợ.",
            },
        ],
    },
    {
        id: "support",
        title: "Sự cố và liên hệ hỗ trợ",
        items: [
            {
                id: "video-error",
                question: "Video không phát hoặc không có tiếng thì phải làm gì?",
                answer: "Kiểm tra kết nối mạng, âm lượng thiết bị và nút tắt tiếng của video, sau đó thử mở lại bài. Nếu vẫn gặp lỗi, gửi tên khóa học và bài học cho người hỗ trợ.",
            },
            {
                id: "download-submit-error",
                question: "Không tải được tài liệu hoặc không nộp được bài ôn tập thì phải làm gì?",
                answer: "Kiểm tra kết nối mạng và thử lại. Với bài ôn tập, hãy giữ nguyên cửa sổ đang làm để thử nộp lại. Nếu lỗi tiếp diễn, ghi lại thông báo lỗi để gửi hỗ trợ.",
            },
            {
                id: "contact-support",
                question: "Tôi liên hệ hỗ trợ ở đâu và cần gửi thông tin gì?",
                answer: "Liên hệ Achan Phương qua Zalo ở cuối trang: nhắn tới số 0367 239 717 hoặc quét mã QR. Gửi tên hoặc mã học sinh, tên khóa học, tên bài và mô tả lỗi; kèm ảnh lỗi nếu có. Không gửi mật khẩu.",
            },
        ],
    },
];

export const faqs = faqGroups.flatMap((group) => group.items);
