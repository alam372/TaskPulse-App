# TaskPulse Frontend Documentation (`frontendTodo`)

End-to-end technical documentation of the `frontendTodo` React application — from initial browser entry point through authentication, routing, CRUD workflows, error handling, and logout (exit point).

---

## 1. Overview & Tech Stack

**TaskPulse** (`frontendTodo`) is a single-page application (SPA) built with React 18 and Vite that manages user-scoped todos against the FastAPI backend in [`../TodoApp`](../TodoApp).

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| UI Library | React / React DOM | `^18.2.0` |
| Routing | React Router DOM | `^6.30.4` (`BrowserRouter`, `Routes`, `Route`, `Navigate`, `useNavigate`) |
| Icons | Lucide React | `^0.344.0` |
| Build Tool / Dev Server | Vite + `@vitejs/plugin-react` | `^5.1.6` / `^4.2.1` |
| HTTP Client | Native `fetch` API | Wrapped in `src/services/api.js` |
| Auth Mechanism | HTTP-Only Cookie (`access_token`) | Sent automatically via `credentials: 'include'` |
| Styling | Vanilla CSS (`src/index.css`) | Custom dark glassmorphic design system with CSS variables |

---

## 2. Repository Structure

```text
frontendTodo/
├── index.html                  # HTML entry point; loads Outfit font & /src/main.jsx
├── package.json                # Dependencies and npm scripts (dev, build, preview)
├── package-lock.json           # Locked npm dependency tree
├── vite.config.js              # Vite config (port 5173 + unused dev proxy rules)
├── README.md                   # Quickstart instructions
└── src/
    ├── main.jsx                # React root mount & global CSS import
    ├── index.css               # Global styles, CSS variables, glassmorphic components
    ├── App.jsx                 # Router, session check, auth guards, Dashboard container
    ├── api/                    # Empty placeholder directory (unused)
    ├── context/                # Empty placeholder directory (unused)
    ├── services/
    │   └── api.js              # Centralized fetch wrapper (authAPI, todosAPI, logout)
    └── components/
        ├── AuthModal.jsx       # Login & registration page (/login)
        ├── Navbar.jsx          # Sticky top header with user badge and Logout button
        ├── TodoStats.jsx       # Derived KPI cards (Total, In Progress, Completed, High)
        ├── TodoList.jsx        # Search, status/priority filters, and task card list
        └── TodoModal.jsx       # Create / Edit task modal dialog
```

> **Note:** `src/api/` and `src/context/` are empty folders. All API calls live in [`src/services/api.js`](src/services/api.js), and shared auth/session state lives inside `AppRoutes` in [`src/App.jsx`](src/App.jsx).

---

## 3. High-Level Lifecycle & Architecture

```mermaid
flowchart TD
    A["index.html (#root)"] --> B["src/main.jsx (ReactDOM.createRoot + StrictMode)"]
    B --> C["App (BrowserRouter)"]
    C --> D["AppRoutes (mount)"]
    D --> E["checkSession(): GET /todos/"]
    E -->|200 OK| F["user = { username: 'User' }"]
    E -->|401 / error| G["user = null"]
    F --> H{"Route Guard"}
    G --> H
    H -->|"/login + logged out"| I["PublicRoute -> AuthModal"]
    H -->|"/dashboard + logged in"| J["ProtectedRoute -> Dashboard"]
    H -->|"/login + logged in"| J
    H -->|"/dashboard + logged out"| I
    H -->|"* (catch-all)"| H
    I -->|"login / register success"| K["handleAuthSuccess() -> /dashboard"]
    K --> J
    J --> L["Navbar + TodoStats + TodoList + TodoModal"]
    L -->|"any 401 response"| M["window event: auth-unauthorized"]
    L -->|"Logout button click"| N["handleLogout(): POST /auth/logout"]
    M --> O["setUser(null) -> navigate('/login')"]
    N --> O
    O --> I
```

---

## 4. Entry Point to Exit Point Walkthrough

### Stage 1: Bootstrap & Entry Point (`index.html` → `main.jsx` → `App.jsx`)

1. **Browser loads [`index.html`](index.html)**
   - Sets document metadata, inline SVG favicon, and loads the `Outfit` Google Font.
   - Provides the mount node `<div id="root"></div>`.
   - Loads `<script type="module" src="/src/main.jsx"></script>`.
2. **[`src/main.jsx`](src/main.jsx) mounts React**
   - Imports global styles from [`src/index.css`](src/index.css).
   - Calls `ReactDOM.createRoot(document.getElementById('root')).render(...)` with `<App />` wrapped in `<React.StrictMode>`.
   - *Development note:* `React.StrictMode` intentionally double-invokes `useEffect` hooks during local development to help surface side-effect bugs, so initial API calls (`checkSession`, `fetchTodos`) may fire twice in dev mode.
3. **[`src/App.jsx`](src/App.jsx) initializes routing**
   - `App` wraps `AppRoutes` in `<BrowserRouter>` from `react-router-dom`, enabling client-side history routing for `/login`, `/dashboard`, and `*`.

---

### Stage 2: Session Restoration & Route Guarding (`AppRoutes`)

Because authentication uses an **HTTP-Only cookie** (`access_token`), JavaScript cannot read the cookie directly to check if a user is logged in. `AppRoutes` solves this by probing the backend on mount:

1. **Initial state:** `user = null`, `loading = true`.
2. **Loading screen:** While `loading` is `true`, `AppRoutes` renders a centered spinner/splash screen (`"Loading TaskPulse..."`) so protected/public routes don't flicker before auth state is known.
3. **`checkSession()` runs inside `useEffect` (on mount):**
   - Calls `todosAPI.getTodos()` (`GET http://localhost:8000/todos/` with `credentials: 'include'`).
   - **If `200 OK`:** The backend validated the `access_token` cookie. `AppRoutes` sets `user` to `{ username: 'User' }` (a placeholder object — see [Section 9](#9-known-quirks--implementation-notes)).
   - **If an error is thrown (e.g., `401 Unauthorized` or network failure):** Sets `user` to `null`.
   - **`finally`:** Sets `loading = false`.
4. **Global 401 listener registered in the same `useEffect`:**
   - Attaches `window.addEventListener('auth-unauthorized', handleUnauthorized)`.
   - On cleanup (unmount), removes the event listener.
   - Whenever any API call returns HTTP `401`, `handleUnauthorized` clears `user` (`setUser(null)`) and navigates to `/login`.
5. **Route evaluation:**

| Route | Wrapper | When `user` is `null` | When `user` is set |
| --- | --- | --- | --- |
| `/login` | `PublicRoute` | Renders `<AuthModal />` | `<Navigate to="/dashboard" replace />` |
| `/dashboard` | `ProtectedRoute` | `<Navigate to="/login" replace />` | Renders `<Dashboard />` |
| `*` (any other path) | Fallback | `<Navigate to="/login" replace />` | `<Navigate to="/dashboard" replace />` |

---

### Stage 3: Authentication Flow (`AuthModal.jsx`)

When unauthenticated, the user lands on `/login`, which renders [`src/components/AuthModal.jsx`](src/components/AuthModal.jsx).

- **Tab switching:** `isLogin` toggles between **Sign In** (`true`) and **Create Account** (`false`), clearing any previous `error` banner.
- **Sign In flow (`handleLoginSubmit`):**
  1. Prevents default form submission, clears `error`, sets `loading = true`.
  2. Calls `authAPI.login(loginUsername, loginPassword)`.
  3. `authAPI.login` encodes credentials as `application/x-www-form-urlencoded` (`URLSearchParams`) to satisfy FastAPI's `OAuth2PasswordRequestForm` dependency and sends `POST http://localhost:8000/auth/token` with `credentials: 'include'`.
  4. On success, the backend sets an HTTP-Only cookie `access_token="Bearer <jwt>"` (`samesite="lax"`, `secure=False`, 20-minute expiration).
  5. `AuthModal` calls `onAuthSuccess({ username: loginUsername })`, which updates `user` in `AppRoutes` and runs `navigate('/dashboard')`.
  6. On failure, displays the server's `detail` message in the `.alert-danger` banner.
- **Create Account flow (`handleRegisterSubmit`):**
  1. Collects `first_name`, `last_name`, `email`, `username`, `password`, and `role` (`user` or `admin`).
  2. Sends `POST http://localhost:8000/auth/` as JSON via `authAPI.register(...)` (note: sends the plaintext password under the JSON key `hashed_password`, which the backend hashes with bcrypt before saving).
  3. **Auto-login:** Immediately after registration succeeds (`201 Created`), calls `authAPI.login(regUsername, regPassword)` to receive the `access_token` cookie.
  4. Calls `onAuthSuccess({ username: regUsername })` → redirects to `/dashboard`.

```mermaid
sequenceDiagram
    actor U as User
    participant AM as AuthModal
    participant API as services/api.js
    participant BE as FastAPI (/auth)
    participant AR as AppRoutes

    U->>AM: Submit Sign In form
    AM->>API: authAPI.login(username, password)
    API->>BE: POST /auth/token (form-urlencoded, credentials: include)
    BE-->>API: 200 OK + Set-Cookie: access_token (HttpOnly)
    API-->>AM: { access_token, type }
    AM->>AR: onAuthSuccess({ username })
    AR->>AR: setUser({ username }), navigate('/dashboard')
```

---

### Stage 4: Dashboard Initialization (`Dashboard` in `App.jsx`)

Once redirected to `/dashboard`, `Dashboard` mounts with:
- `todos` (`[]`) — the master list of the user's tasks
- `isModalOpen` (`false`) — controls `TodoModal` visibility
- `todoToEdit` (`null`) — `null` when creating a new task, or the selected todo object when editing

On mount (`useEffect` with `[]`):
1. Calls `fetchTodos()` → `todosAPI.getTodos()` (`GET /todos/` with cookie).
2. Stores the returned array with `setTodos(todoList || [])`.
3. On error, logs to console and falls back to `setTodos([])`.

---

### Stage 5: Dashboard UI, Derived Metrics & Client-Side Filtering

`Dashboard` passes `user`, `todos`, and handler callbacks down to its child components:

1. **[`Navbar.jsx`](src/components/Navbar.jsx)**
   - Returns `null` if `!user`.
   - Computes avatar initials: uses `first_name[0] + last_name[0]` if present, otherwise `username.slice(0, 2).toUpperCase()`, falling back to `'U'`.
   - Displays display name, role badge (defaults to `'User'`), and the **Logout** button.
2. **[`TodoStats.jsx`](src/components/TodoStats.jsx)**
   - Filters out any non-object entries (`validTodos`).
   - Computes four stats purely in memory (no extra network call):
     - **Total Tasks:** `validTodos.length`
     - **In Progress:** `!t.complete`
     - **Completed:** `Boolean(t.complete)`
     - **High Priority:** `Number(t.priority) >= 4`
3. **[`TodoList.jsx`](src/components/TodoList.jsx)**
   - Maintains three local UI filter states: `search` (`''`), `filter` (`'all' | 'pending' | 'completed'`), and `priorityFilter` (`'all' | 'high' | 'medium' | 'low'`).
   - Computes `filteredTodos` on every render by combining:
     - Case-insensitive substring match against `todo.title` and `todo.description`
     - Status match (`complete` boolean)
     - Priority bucket: **High** (`4–5`), **Medium** (`3`), **Low** (`1–2`)
   - Renders either the empty state (with a context-aware prompt) or the list of `.todo-card` items with checkbox, priority badge, description, Edit button, and Delete button.

---

### Stage 6: Todo CRUD Workflows (`Dashboard` + `TodoModal.jsx` + `api.js`)

| User Action | Handler & Flow | API Call | How Local State Updates |
| --- | --- | --- | --- |
| **Create Task** | Click **New Task** → `setTodoToEdit(null)`, `setIsModalOpen(true)` → submit `TodoModal` → `handleSaveTodo(data)` | `POST /todos/create-todo` | **Refetches** full list via `await fetchTodos()`, then closes modal |
| **Edit Task** | Click Edit icon → `setTodoToEdit(todo)`, `setIsModalOpen(true)` → submit `TodoModal` → `handleSaveTodo(data)` | `PUT /todos/update-todo/{id}` | **Refetches** full list via `await fetchTodos()`, then closes modal |
| **Toggle Complete** | Click checkbox in `TodoList` → `handleToggleComplete(todo)` | `PUT /todos/update-todo/{id}` (full todo payload with flipped `complete`) | **Updates in place** using `prev.map(...)` |
| **Delete Task** | Click Trash icon → `window.confirm(...)` → `handleDeleteTodo(id)` | `DELETE /todos/delete-todo/{id}` (`204 No Content`) | **Filters in place** using `prev.filter(...)` |

**How [`TodoModal.jsx`](src/components/TodoModal.jsx) works:**
- A `useEffect` watches `[todoToEdit, isOpen]`:
  - When `todoToEdit` is provided, populates `title`, `description`, `priority`, and `complete` with that todo's values.
  - Otherwise resets fields to blank defaults (`title=''`, `description=''`, `priority=3`, `complete=false`).
- Returns `null` when `!isOpen`.
- Clicking the dimmed backdrop (`.modal-overlay`) closes the modal; clicking inside `.modal-content` calls `e.stopPropagation()` so it stays open.
- Validates `title` and `description` as required (`minLength={1}`), matching backend Pydantic validation (`Field(min_length=1)`).

```mermaid
sequenceDiagram
    actor U as User
    participant DL as TodoList / TodoModal
    participant D as Dashboard (App.jsx)
    participant API as services/api.js
    participant BE as FastAPI (/todos)

    U->>DL: Submit Create / Edit form
    DL->>D: onSave({ title, description, priority, complete })
    alt Creating new task
        D->>API: todosAPI.createTodo(data)
        API->>BE: POST /todos/create-todo
        BE-->>API: 201 Created (todo JSON)
    else Editing existing task
        D->>API: todosAPI.updateTodo(id, data)
        API->>BE: PUT /todos/update-todo/{id}
        BE-->>API: 200 OK
    end
    D->>API: fetchTodos() -> todosAPI.getTodos()
    API->>BE: GET /todos/
    BE-->>API: 200 OK (updated todo list)
    D->>D: setTodos(todoList)
    DL->>DL: onClose()
```

---

### Stage 7: Central Response Handling & Session Expiry (`api.js`)

Every `authAPI` and `todosAPI` call passes through `handleResponse(response)` in [`src/services/api.js`](src/services/api.js#L23-L38):

1. **HTTP `401` (Unauthorized / Expired Cookie):**
   - Dispatches `window.dispatchEvent(new Event('auth-unauthorized'))`.
   - `AppRoutes`' listener catches it, calls `setUser(null)`, and redirects to `/login`.
   - Still continues parsing the JSON body and throws an `Error` with `data.detail` so callers (like `AuthModal`) can display an error message.
2. **HTTP `204` (No Content — e.g., Delete):**
   - Returns `true` immediately without calling `response.json()`.
3. **Other non-OK responses (`!response.ok`):**
   - Extracts `data.detail` (handles both string errors and JSON-stringified validation arrays from FastAPI).
   - Throws `new Error(...)`.
4. **OK responses (`2xx`):**
   - Returns parsed JSON (or `{}` if the body is empty).

---

### Stage 8: Exit Point — Explicit Logout

The normal application exit point is clicking **Logout** in [`Navbar.jsx`](src/components/Navbar.jsx):

1. `Navbar` invokes `onLogout`, which is `handleLogout` in `AppRoutes` ([`src/App.jsx`](src/App.jsx#L137-L141)).
2. `handleLogout` calls `await logout()` in [`src/services/api.js`](src/services/api.js#L4-L13).
3. `logout()` sends `POST http://localhost:8000/auth/logout` with `credentials: 'include'`. Network errors are caught and ignored so the client still exits cleanly even if the backend is unreachable.
4. On the backend, `POST /auth/logout` calls `response.delete_cookie("access_token")`.
5. `AppRoutes` executes `setUser(null)` and `navigate('/login')`, unmounting `Dashboard` (and clearing its `todos` state) and returning the user to `AuthModal`.

> **Unintended/Forced Exit:** If the 20-minute JWT cookie expires (or is deleted/invalidated) while the user is working, the next API request returns `401`, triggering the `auth-unauthorized` event and executing the same teardown (`setUser(null)` → `navigate('/login')`).

```mermaid
flowchart LR
    A["Logout Button (Navbar)"] --> B["handleLogout() (AppRoutes)"]
    B --> C["POST /auth/logout (credentials: include)"]
    C --> D["Backend deletes access_token cookie"]
    D --> E["setUser(null) -> Dashboard unmounts"]
    E --> F["navigate('/login') -> AuthModal"]
    G["401 on any API call"] --> H["Event: auth-unauthorized"]
    H --> E
```

---

## 5. Complete API Service Contract (`src/services/api.js`)

Base URL: `const API_BASE_URL = 'http://localhost:8000'`  
All requests include `credentials: 'include'`.

| Frontend Function | HTTP Method & Path | Content-Type / Request Body | Backend Success Response |
| --- | --- | --- | --- |
| `authAPI.login(username, password)` | `POST /auth/token` | `application/x-www-form-urlencoded`: `username`, `password` | `200 OK` + sets `access_token` HttpOnly cookie + `{ access_token, type }` |
| `authAPI.register(userData)` | `POST /auth/` | `application/json`: `email`, `username`, `first_name`, `last_name`, `hashed_password`, `is_active`, `role` | `201 Created` (empty body) |
| `logout()` | `POST /auth/logout` | No body | `200 OK` + deletes `access_token` cookie |
| `todosAPI.getTodos()` | `GET /todos/` | No body | `200 OK` + array of todo objects |
| `todosAPI.createTodo(todoData)` | `POST /todos/create-todo` | `application/json`: `title`, `description`, `priority` (int), `complete` (bool) | `201 Created` + created todo object |
| `todosAPI.updateTodo(id, todoData)` | `PUT /todos/update-todo/{id}` | `application/json`: `title`, `description`, `priority` (int), `complete` (bool) | `200 OK` (empty body) |
| `todosAPI.deleteTodo(id)` | `DELETE /todos/delete-todo/{id}` | No body | `204 No Content` |

---

## 6. Component Props & State Reference

| Component | File | Local State | Props Received |
| --- | --- | --- | --- |
| `App` | [`src/App.jsx`](src/App.jsx) | None | None |
| `AppRoutes` | [`src/App.jsx`](src/App.jsx) | `user`, `loading` | None |
| `ProtectedRoute` | [`src/App.jsx`](src/App.jsx) | None | `user`, `children` |
| `PublicRoute` | [`src/App.jsx`](src/App.jsx) | None | `user`, `children` |
| `Dashboard` | [`src/App.jsx`](src/App.jsx) | `todos`, `isModalOpen`, `todoToEdit` | `user`, `onLogout` |
| `AuthModal` | [`src/components/AuthModal.jsx`](src/components/AuthModal.jsx) | `isLogin`, `error`, `loading`, login fields, registration fields | `onAuthSuccess` |
| `Navbar` | [`src/components/Navbar.jsx`](src/components/Navbar.jsx) | None | `user`, `onLogout` |
| `TodoStats` | [`src/components/TodoStats.jsx`](src/components/TodoStats.jsx) | None | `todos` |
| `TodoList` | [`src/components/TodoList.jsx`](src/components/TodoList.jsx) | `search`, `filter`, `priorityFilter` | `todos`, `onToggleComplete`, `onEdit`, `onDelete`, `onOpenCreateModal` |
| `TodoModal` | [`src/components/TodoModal.jsx`](src/components/TodoModal.jsx) | `title`, `description`, `priority`, `complete`, `loading` | `isOpen`, `onClose`, `onSave`, `todoToEdit` |

---

## 7. Design System & Styling (`src/index.css`)

- **Theme:** Dark glassmorphic UI with layered radial background gradients and blurred translucent panels (`.glass-panel`, `.glass-card`).
- **Color tokens (`:root`):** Deep navy base (`--bg-dark: #090d16`), indigo/violet primary gradient (`#6366f1 → #8b5cf6`), semantic status colors (`--success`, `--warning`, `--danger`).
- **Typography:** `Outfit` loaded from Google Fonts in `index.html`.
- **Responsive breakpoint:** `@media (max-width: 640px)` stacks toolbar controls, expands filter tabs full-width, and collapses two-column `.form-row` inputs into a single column.
- **Animations:** `fadeIn` on modal overlays and `scaleUp` on modal dialogs.

---

## 8. Configuration & Running

- **Scripts ([`package.json`](package.json)):**
  - `npm run dev` — starts the Vite dev server on `http://localhost:5173`.
  - `npm run build` — outputs the production bundle via Vite.
  - `npm run preview` — previews the production build locally.
- **CORS & Proxy ([`vite.config.js`](vite.config.js)):**
  - `vite.config.js` configures a dev proxy for `/auth` and `/todos` pointing to `http://localhost:8000`.
  - However, because `API_BASE_URL` in `src/services/api.js` is explicitly `'http://localhost:8000'`, browser requests bypass the Vite proxy and hit FastAPI directly. This works because [`../TodoApp/main.py`](../TodoApp/main.py) enables CORS with `allow_credentials=True` for `http://localhost:5173` (and `127.0.0.1` / `localhost` on any port).

---

## 9. Known Quirks & Implementation Notes

1. **README vs. actual auth implementation:** [`README.md`](README.md) describes *"automatic token storage and headers injection"*, while the actual code uses HTTP-Only cookies with `credentials: 'include'` and does not use `localStorage` or `Authorization` headers.
2. **Placeholder user profile:** There is no `/auth/me` endpoint. After a browser refresh, `checkSession()` sets `user = { username: 'User' }`. After login/registration, `AuthModal` passes only `{ username }`. As a result, `Navbar` rarely sees `first_name`, `last_name`, or `role` and falls back to displaying the username and `'User'` badge.
3. **`TodoModal` error handling:** In [`src/components/TodoModal.jsx`](src/components/TodoModal.jsx#L38-L40), `handleSubmit` catches save errors with `console.error(err)` without displaying a banner to the user or closing the modal.
4. **401 event on failed login:** Because `authAPI.login` uses `handleResponse`, an invalid password (`401`) also dispatches the `auth-unauthorized` event (harmless when already on `/login`, though redundant).
5. **Double fetch on Dashboard entry after refresh:** On initial page load while logged in, `checkSession()` calls `GET /todos/` to verify the session, then `Dashboard` mounts and calls `GET /todos/` again to populate the UI (since `checkSession` discards the fetched list).
6. **Unused import & empty folders:** `authAPI` is imported in [`src/App.jsx`](src/App.jsx#L8) but unused there (only `AuthModal.jsx` uses it), and `src/api/` and `src/context/` are empty.
