import React from 'react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';
import { AIFeedbackModal } from './AIFeedbackModal';
import { EditProfileModal } from './EditProfileModal';
import { TaskModal } from './TaskModal';
import { LogModal } from './LogModal';

export function ModalManager() {
  const { activeModal, setActiveModal, modalData } = useAppContext();

  const closeModal = () => {
    setActiveModal(null);
  };

  return (
    <>
      <CreateWorkspaceModal isOpen={activeModal === 'create-workspace'} onClose={closeModal} />
      <AIFeedbackModal isOpen={activeModal === 'ai-feedback'} onClose={closeModal} data={modalData as any} />
      <EditProfileModal isOpen={activeModal === 'edit-profile'} onClose={closeModal} />
      <TaskModal isOpen={activeModal === 'task'} onClose={closeModal} data={modalData as any} />
      <LogModal isOpen={activeModal === 'log'} onClose={closeModal} data={modalData as any} />
    </>
  );
}
