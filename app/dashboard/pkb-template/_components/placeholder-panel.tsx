import { PKB_PLACEHOLDERS } from "@/lib/pkb-placeholders";
import { BentoTile } from "@/components/ui/hrd";

type PlaceholderPanelProps = {
  onInsertPlaceholder: (key: string) => void;
};

export function PlaceholderPanel({ onInsertPlaceholder }: PlaceholderPanelProps) {
  return (
    <BentoTile
      span={4}
      title="Placeholder dinamis"
      subtitle="Klik Sisipkan untuk memasukkan token ke posisi kursor."
    >
      <div className="hrd-ph-list">
        {PKB_PLACEHOLDERS.map((placeholder) => (
          <div key={placeholder.key} className="hrd-ph-item">
            <div className="min-w-0">
              <b>{placeholder.label}</b>
              <code className="block truncate">{`{{${placeholder.key}}}`}</code>
              <span className="dim block text-[14px]">
                {placeholder.description}
              </span>
            </div>
            <button
              type="button"
              className="hrd-btn sm shrink-0"
              onClick={() => onInsertPlaceholder(placeholder.key)}
            >
              Sisipkan
            </button>
          </div>
        ))}
      </div>
    </BentoTile>
  );
}
