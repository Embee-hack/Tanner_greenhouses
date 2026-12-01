import PageHeader from "@/components/shared/PageHeader";
import ActivityFeed from "@/components/dashboard/ActivityFeed";

export default function ActivityLogPage() {
  return (
    <div className="p-4 md:p-6">
      <PageHeader title="Activity log" subtitle="Review recorded changes, who made them, and when they happened." />
      <ActivityFeed />
    </div>
  );
}
