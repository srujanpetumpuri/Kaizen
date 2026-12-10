import { OptionalPage } from "@/components/OptionalPage";
import { NotesArchive } from "@/components/NotesView";

export default function NotesPage() {
  return (
    <OptionalPage id="notes">
      <NotesArchive />
    </OptionalPage>
  );
}
