const API = "https://api.k12hunar.com/api/v1";

async function getJSON(path) {
  const res = await fetch(`${API}${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

const unwrap = (d) => d?.data ?? d?.content ?? d;

export async function fetchProjects() {
  return unwrap(await getJSON("/public/mentor-mentee/projects"));
}

export async function fetchProject(id) {
  return unwrap(await getJSON(`/public/mentor-mentee/projects/${id}`));
}

export async function fetchMentors() {
  const data = unwrap(await getJSON("/mentors/public"));
  return Array.isArray(data) ? data : data?.mentors ?? [];
}

// Project -> mentor who created it
export function findMentor(mentors, project) {
  return (
    (project.createdByMentorProfileId != null &&
      mentors.find((m) => m.mentorProfileId === project.createdByMentorProfileId)) ||
    (project.createdByUserId != null &&
      mentors.find((m) => m.userId === project.createdByUserId)) ||
    null
  );
}
