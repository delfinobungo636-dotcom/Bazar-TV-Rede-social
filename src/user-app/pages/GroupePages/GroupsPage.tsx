// GroupsPage.tsx — Bazar TV Groups / Community entry point (Enterprise Edition)
import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { ProfileInboxModal } from '../Profile/ProfileInboxModal';
import { GroupsHubModal, GroupsHubUser } from '../GroupePages/GroupsHubModal';

interface GroupsPageProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

const useTimeBasedTheme = (isActive: boolean): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);

  useEffect(() => {
    if (!isActive) return;
    const checkTime = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    checkTime();
    const interval = window.setInterval(checkTime, 60000);
    return () => window.clearInterval(interval);
  }, [isActive]);

  return isDayTime;
};

export const GroupsPage: React.FC<GroupsPageProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const { user, userData } = useAuth();
  const myUid = user?.uid || '';

  const isDay = useTimeBasedTheme(isOpen);

  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [inboxTargetUser, setInboxTargetUser] = useState<GroupsHubUser | null>(null);

  const myName = userData?.name || user?.displayName || 'Eu';
  const myAvatar = userData?.profileImage || user?.photoURL || undefined;

  const openDirectMessage = (member: GroupsHubUser) => {
    setInboxTargetUser(member);
    setIsInboxOpen(true);
  };

  const closeDirectMessage = () => {
    setIsInboxOpen(false);
  };

  if (!isOpen) return null;
  if (!myUid) return null;

  return (
    <>
      <GroupsHubModal
        isOpen={isOpen}
        onClose={onClose}
        myUid={myUid}
        myName={myName}
        myAvatar={myAvatar}
        isDay={isDay}
        showToast={onShowToast || console.log}
        onOpenDirectMessage={openDirectMessage}
      />

      <ProfileInboxModal
        isOpen={isInboxOpen}
        onClose={closeDirectMessage}
        myUid={myUid}
        myName={myName}
        myAvatar={myAvatar}
        onShowToast={onShowToast}
        targetUserId={inboxTargetUser?.id}
        targetUserData={inboxTargetUser}
      />
    </>
  );
};

export default GroupsPage;