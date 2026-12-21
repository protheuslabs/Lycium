import LyciumClientShell from "../LyciumClientShell";
import SectionAvailability from "../../components/Tools/SectionAvailability";

export default function ToolsPage() {
  return <SectionAvailability section="tools"><LyciumClientShell initialPath="/tools" /></SectionAvailability>;
}
