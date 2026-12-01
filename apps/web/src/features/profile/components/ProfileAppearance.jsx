import ThemeSwitcher from "@/components/ui/ThemeSwitcher.jsx";

export default function ProfileAppearance() {
    return (
        <section aria-label="Giao diện" className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-card">
            <ThemeSwitcher variant="profile" />
        </section>
    );
}
