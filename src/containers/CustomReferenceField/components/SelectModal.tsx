import { useEffect, useState, useCallback } from "react";
import {
  ModalBody,
  ModalHeader,
  ModalFooter,
  Button,
  Select,
  Table,
} from "@contentstack/venus-components";

export interface ReferenceValue {
  uid: string;
  _content_type_uid: string;
  title: string;
}

interface EntryItem {
  title: string;
  uid: string;
  created_at: string;
}

interface SelectModalProps {
  closeModal?: () => void;
  referenceTo: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stack: any;
  onSave: (selected: ReferenceValue[]) => void;
  /** References already saved in the field. The picker opens with them selected. */
  initialSelected?: ReferenceValue[];
}

const columns = [
  { Header: "Title", accessor: "title", default: true, disableSortBy: true },
  { Header: "UID", accessor: "uid", disableSortBy: true },
  {
    Header: "Created At",
    accessor: "created_at",
    disableSortBy: true,
    Cell: ({ value }: { value: string }) =>
      new Date(value).toLocaleDateString(),
  },
];

const SelectModal: React.FC<SelectModalProps> = ({
  closeModal,
  referenceTo,
  stack,
  onSave,
  initialSelected = [],
}) => {
  const options = referenceTo.map((ct) => ({ label: ct, value: ct }));
  const [selectedContentType, setSelectedContentType] = useState(
    options[0] ?? null
  );
  const [entries, setEntries] = useState<EntryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ReferenceValue[]>(initialSelected);

  useEffect(() => {
    if (!selectedContentType || !stack) return;

    let cancelled = false;
    setLoading(true);

    stack
      .contentType(selectedContentType.value)
      .entry()
      .query()
      .find()
      .then((response: { items: EntryItem[] }) => {
        if (!cancelled) {
          setEntries(response.items ?? []);
        }
      })
      .catch((err: unknown) => {
        console.error("Failed to fetch entries:", err);
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedContentType, stack]);

  const handleSelectedRows = useCallback(
    (selectedRows: EntryItem[]) => {
      if (!selectedContentType) return;

      // Keep selections from other content types, and selections of this
      // content type that the table does not show (not loaded, or past the
      // first page of results). The table reports only the rows it shows.
      const shown = new Set(entries.map((e) => e.uid));
      const otherSelections = selected.filter(
        (s) => s._content_type_uid !== selectedContentType.value || !shown.has(s.uid)
      );

      const currentSelections = selectedRows.map((entry) => ({
        uid: entry.uid,
        _content_type_uid: selectedContentType.value,
        title: entry.title,
      }));

      setSelected([...otherSelections, ...currentSelections]);
    },
    [selectedContentType, selected, entries]
  );

  const handleAdd = () => {
    onSave(selected);
    closeModal?.();
  };

  // The Venus Table identifies rows by `uniqueKey` (uid), not by index, and
  // reads this only when it mounts. The `key` on the Table below remounts it
  // when the entries load, so the saved references show as selected.
  const initialSelectedRowIds: Record<string, boolean> = {};
  if (selectedContentType) {
    entries.forEach((entry) => {
      if (
        selected.some(
          (s) =>
            s.uid === entry.uid &&
            s._content_type_uid === selectedContentType.value
        )
      ) {
        initialSelectedRowIds[entry.uid] = true;
      }
    });
  }

  return (
    <>
      <ModalHeader title="Select Reference" closeModal={closeModal} />
      <ModalBody>
        <div className="select-modal-content">
          <div className="selector-row">
            <Select
              options={options}
              value={selectedContentType}
              onChange={(option: { label: string; value: string }) =>
                setSelectedContentType(option)
              }
              placeholder="Select content type"
              selectLabel="Content Type"
            />
          </div>
          {selected.length > 0 && (
            <p className="selected-count">
              {selected.length} entry{selected.length !== 1 ? "ies" : "y"}{" "}
              selected
            </p>
          )}
          <div className="table-wrapper">
            <Table
              key={`${selectedContentType?.value ?? ""}:${loading ? "loading" : entries.length}`}
              columns={columns}
              data={entries}
              uniqueKey="uid"
              loading={loading}
              totalCounts={entries.length}
              isRowSelect={true}
              getSelectedRow={handleSelectedRows}
              initialSelectedRowIds={initialSelectedRowIds}
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button buttonType="light" onClick={closeModal}>
          Cancel
        </Button>
        <Button onClick={handleAdd} disabled={selected.length === 0}>
          Add Selected ({selected.length})
        </Button>
      </ModalFooter>
    </>
  );
};

export default SelectModal;
