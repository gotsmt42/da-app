/** JobChatSheet — แชทของงานเป็นแผ่นเด้งขึ้น: มือถือสูงเกือบเต็มจอ (ปัดลงปิด) · คอม = หน้าต่างกลางจอ */
import useNoPageZoom from "@/shared/hooks/useNoPageZoom";
import JobSubDialog from "@/shared/ui/JobSubDialog";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import ProjectAvatar from "./ProjectAvatar";
import JobChat from "./JobChat";

export default function JobChatSheet({ event, open, onClose }) {
  useNoPageZoom(open);
  const place = event.site || event.company || event.title || "งาน";
  return (
    <JobSubDialog tall icon={<ProjectAvatar name={place} size={40} />} open={open} onClose={onClose} title={place}
      sub={["แชทงาน", event.title, event.system, event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event).split(" - ")[0]}` : ""].filter(Boolean).join(" · ")}>
      <JobChat fill eventId={event._id} />
    </JobSubDialog>
  );
}
