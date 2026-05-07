export const routeModuleLoaders = {
  dashboard: () => Promise.resolve({}),
  students: () => Promise.resolve({}),
  academic: () => Promise.resolve({}),
  teachers: () => Promise.resolve({}),
  admin: () => Promise.resolve({}),
  portal: () => Promise.resolve({})
};

export type RouteModuleKey = keyof typeof routeModuleLoaders;

const preloadCache = new Map<RouteModuleKey, Promise<unknown>>();
const loadedModules = new Map<RouteModuleKey, unknown>();

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isRetryableImportError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(message);
}

function cleanPath(path: string) {
  if (!path) return "/";
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    return new URL(path, base).pathname;
  } catch {
    return path.split(/[?#]/)[0] || "/";
  }
}

export function getRouteModuleKey(path: string): RouteModuleKey | null {
  const pathname = cleanPath(path);

  if (pathname === "/dashboard") return "dashboard";
  if (pathname === "/students" || pathname.startsWith("/students/")) return "students";
  if (pathname === "/teachers") return "teachers";
  if (pathname === "/analytics" || pathname === "/graduation" || pathname === "/users" || pathname === "/permissions") return "admin";
  if (pathname.startsWith("/preview/")) return "admin";
  if (pathname === "/student-portal" || pathname.startsWith("/student-portal/")) return "portal";
  if (pathname === "/parent-portal" || pathname.startsWith("/parent-portal/")) return "portal";
  if (
    pathname === "/student-changes" ||
    pathname === "/courses" ||
    pathname === "/course-selection" ||
    pathname === "/grades/input" ||
    pathname === "/grades/audit" ||
    pathname === "/attendance"
  ) {
    return "academic";
  }

  return null;
}

export function preloadRoute(path: string) {
  const key = getRouteModuleKey(path);
  if (!key) return Promise.resolve();
  return Promise.resolve();
}

export function preloadAllRoutes() {
  return Promise.resolve();
}

function preloadRouteByKey(key: RouteModuleKey) {
  return loadRouteModule(key);
}

export function getLoadedRouteModule<TModule>(key: RouteModuleKey) {
  return loadedModules.get(key) as TModule | undefined;
}

export function loadRouteModule(key: RouteModuleKey) {
  const loaded = loadedModules.get(key);
  if (loaded) return Promise.resolve(loaded);

  const cached = preloadCache.get(key);
  if (cached) return cached;

  const task = routeModuleLoaders[key]()
    .catch(async (error) => {
      if (!isRetryableImportError(error)) throw error;
      await wait(250);
      return routeModuleLoaders[key]();
    })
    .then((module) => {
      loadedModules.set(key, module);
      return module;
    })
    .catch((error) => {
      preloadCache.delete(key);
      throw error;
    });
  preloadCache.set(key, task);
  return task;
}
