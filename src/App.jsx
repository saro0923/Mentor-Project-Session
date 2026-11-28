import ProjectDetail from "./ProjectDetail";

export default function App() {
  const id = new URLSearchParams(location.search).get("id") || "1";
  return <ProjectDetail id={id} />;
}
