import { ArrowUpRight, Database } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, DataState, Page } from "../components/WorkspaceUI.jsx";
import { useAdminData } from "../workspace.js";

export default function AdminAdvancedPage() {
    const state = useAdminData("overview", true);
    return (
        <Page
            title="Dữ liệu nâng cao"
            description="Tra cứu dữ liệu gốc phục vụ kiểm tra và hỗ trợ kỹ thuật."
        >
            <div className="aw-note">
                Chế độ chỉ xem. Sử dụng mục Người dùng và Khóa học để thực hiện
                thay đổi có ghi nhật ký. Tiến độ, bài làm và chứng nhận được giữ
                nguyên.
            </div>
            <DataState {...state}>
                <div className="aw-cards">
                    {state.data?.tables.map((table) => (
                        <Link
                            className="aw-card"
                            key={table.key}
                            to={`/admin/data/${table.key}`}
                        >
                            <div className="aw-card-top">
                                <span className="aw-avatar">
                                    <Database size={19} />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <h2>{table.label}</h2>
                                    <p>{table.description}</p>
                                </div>
                                <ArrowUpRight size={16} className="shrink-0" />
                            </div>
                            <div className="aw-card-footer">
                                <Badge>{table.group}</Badge>
                                <span>{table.count} bản ghi</span>
                            </div>
                        </Link>
                    ))}
                </div>
            </DataState>
        </Page>
    );
}
