import CollapsibleSection from "../../../../../components/CollapsibleSection/CollapsibleSection";
import MemberListChannel from "../../../../../components/MemberListChannel/MemberListChannel";
import type { ChannelMember } from "../../../../../types/channel.type";

interface MemberChannelProps {
  members: ChannelMember[];
}

export default function MemberChannel({ members }: MemberChannelProps) {
  return (
    <CollapsibleSection title="Thành viên trong kênh" defaultOpen fill>
      <MemberListChannel members={members} fill />
    </CollapsibleSection>
  );
}
