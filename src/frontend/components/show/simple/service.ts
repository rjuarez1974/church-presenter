import { get } from "svelte/store"
import { uid } from "uid"
import { activeProject, projects, projectView } from "../../../stores"
import { history } from "../../helpers/history"

// make sure a service order is open: the one in use, else the latest one, else a new one
export function ensureService() {
    const all = get(projects)
    let id = get(activeProject)
    if (!id || !all[id] || all[id].deleted) {
        id =
            Object.entries(all)
                .filter(([_id, a]) => !a.deleted && !a.archived)
                .sort((a, b) => (b[1].used || b[1].modified || b[1].created || 0) - (a[1].used || a[1].modified || a[1].created || 0))[0]?.[0] || null
    }

    if (!id) {
        id = uid()
        history({ id: "UPDATE", oldData: { id }, location: { page: "show", id: "project" } })
    }

    activeProject.set(id)
    projectView.set(false)
}
