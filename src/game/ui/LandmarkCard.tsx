import type { ReactNode } from "react";
import { landmarkCard } from "../core/landmarkHistory";
import { LANDMARK_TEXT } from "../../content/landmarkHistoryText";

type ModalProps = {
  title: string;
  eyebrow?: string;
  className?: string;
  close: () => void;
  children: ReactNode;
};

/** A monument's history card in the HUD's own modal (its own chunk). */
export default function LandmarkCard({
  id,
  Modal,
  close,
}: {
  id: string;
  Modal: (props: ModalProps) => ReactNode;
  close: () => void;
}) {
  const card = landmarkCard(id);
  if (!card) return null;
  return (
    <Modal eyebrow={card.eyebrow} title={card.name} close={close} className="history-card">
      {(LANDMARK_TEXT[id] ?? []).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Modal>
  );
}
