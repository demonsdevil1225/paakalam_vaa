"use client";

interface Member {
  nickname: string;
  userId: string;
  socketId: string;
  isMod?: boolean;
}

interface MemberListProps {
  members: Member[];
}

export default function MemberList({ members }: MemberListProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-700 shrink-0">
        <h3 className="font-semibold text-sm">Members ({members.length})</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5 min-h-0">
        {members.map((member) => (
          <div key={member.socketId} className="flex items-center gap-2 py-2 px-2 rounded hover:bg-gray-700/50">
            <div className="w-2 h-2 bg-green-500 rounded-full shrink-0" />
            <span className="text-sm text-gray-200 truncate">{member.nickname}</span>
            {member.isMod && (
              <span className="text-[10px] bg-purple-600/30 text-purple-300 px-1.5 py-0.5 rounded shrink-0">Mod</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
