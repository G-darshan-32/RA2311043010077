# Notification System Design

---

## Stage 1

### Core Actions the Notification Platform Should Support

1. Fetch all notifications for a logged-in student
2. Fetch unread notifications only
3. Mark a notification as read
4. Mark all notifications as read
5. Fetch notifications filtered by type (Placement, Event, Result)
6. Receive real-time notifications without polling

### REST API Contract

All endpoints require an `Authorization: Bearer <token>` header.

---

#### 1. Get All Notifications

```
GET /api/notifications
```

Headers:
```json
{
  "Authorization": "Bearer <token>"
}
```

Response `200`:
```json
{
  "notifications": [
    {
      "id": "uuid",
      "type": "Placement",
      "message": "CSX Corporation hiring",
      "isRead": false,
      "createdAt": "2026-04-22T17:51:18Z"
    }
  ],
  "total": 50
}
```

---

#### 2. Get Unread Notifications

```
GET /api/notifications?isRead=false
```

Response `200`:
```json
{
  "notifications": [...],
  "unreadCount": 12
}
```

---

#### 3. Get Notifications by Type

```
GET /api/notifications?type=Placement
```

Query params: `type` = `Placement` | `Result` | `Event`

Response `200`:
```json
{
  "notifications": [...],
  "total": 8
}
```

---

#### 4. Mark a Notification as Read

```
PATCH /api/notifications/:id/read
```

Response `200`:
```json
{
  "id": "uuid",
  "isRead": true
}
```

---

#### 5. Mark All Notifications as Read

```
PATCH /api/notifications/read-all
```

Response `200`:
```json
{
  "message": "All notifications marked as read",
  "updatedCount": 12
}
```

---

#### 6. Get Priority Inbox (Top N)

```
GET /api/notifications/priority?n=10
```

Response `200`:
```json
{
  "total": 50,
  "topN": 10,
  "notifications": [...]
}
```

---

### Real-Time Notification Mechanism

**Chosen approach: WebSockets (via Socket.IO)**

- On login, the frontend opens a persistent WebSocket connection authenticated with the Bearer token.
- When a new notification is created server-side, the server emits a `notification:new` event to the student's socket room.
- The frontend listens and appends the notification to the inbox without a page reload.

**Why WebSockets over SSE or polling:**
- Bi-directional — allows future features like acknowledgements
- Lower latency than polling
- More browser support than SSE for complex use cases

**Socket event contract:**
```json
{
  "event": "notification:new",
  "data": {
    "id": "uuid",
    "type": "Placement",
    "message": "Google hiring drive announced",
    "createdAt": "2026-04-22T18:00:00Z"
  }
}
```

---

## Stage 2

### Recommended Database: PostgreSQL (Relational)

**Reason for choice:**
- Notifications have a clear, consistent schema (id, studentID, type, message, isRead, createdAt)
- We need efficient queries by `studentID`, `isRead`, `type`, and `createdAt`
- PostgreSQL supports ENUM types natively, partial indexes, and scales well with proper indexing
- ACID compliance ensures no notification is lost or duplicated

---

### DB Schema

```sql
CREATE TYPE notification_type AS ENUM ('Placement', 'Result', 'Event');

CREATE TABLE students (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE notifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  notification_type notification_type NOT NULL,
  message           TEXT NOT NULL,
  is_read           BOOLEAN DEFAULT FALSE,
  created_at        TIMESTAMP DEFAULT NOW()
);
```

---

### Indexes

```sql
-- Most common query: unread notifications for a student, sorted by recency
CREATE INDEX idx_notifications_student_unread
  ON notifications (student_id, is_read, created_at DESC);

-- Filter by type
CREATE INDEX idx_notifications_type
  ON notifications (notification_type);
```

---

### SQL Queries for Stage 1 APIs

**Get all notifications for a student:**
```sql
SELECT * FROM notifications
WHERE student_id = $1
ORDER BY created_at DESC;
```

**Get unread notifications:**
```sql
SELECT * FROM notifications
WHERE student_id = $1 AND is_read = FALSE
ORDER BY created_at DESC;
```

**Get notifications by type:**
```sql
SELECT * FROM notifications
WHERE student_id = $1 AND notification_type = $2
ORDER BY created_at DESC;
```

**Mark one as read:**
```sql
UPDATE notifications
SET is_read = TRUE
WHERE id = $1 AND student_id = $2;
```

**Mark all as read:**
```sql
UPDATE notifications
SET is_read = TRUE
WHERE student_id = $1 AND is_read = FALSE;
```

---

### Problems as Data Volume Increases

| Problem | Cause | Solution |
|---|---|---|
| Slow reads | Full table scans on large notifications table | Composite indexes on (student_id, is_read, created_at) |
| Slow writes | Index maintenance overhead on every INSERT | Use partial indexes; batch inserts for bulk notifications |
| Table bloat | Old read notifications accumulate | Archive or delete notifications older than N days |
| Connection exhaustion | 50,000 students querying simultaneously | Connection pooling (PgBouncer), read replicas |
| Hot rows | Mark-all-read updates millions of rows | Soft-delete pattern or cursor-based pagination |

---

## Stage 3

### Is the Query Accurate?

```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
```

The query is logically correct — it returns unread notifications for a student in reverse chronological order.

### Why Is It Slow?

With 50,000 students and 5,000,000 notifications:
- Without an index on `(studentID, isRead, createdAt)`, PostgreSQL performs a **full sequential scan** of 5M rows
- `SELECT *` fetches all columns including large `message` fields unnecessarily
- `ORDER BY createdAt DESC` requires an in-memory sort if no index supports it

### What Would You Change?

```sql
-- Add a composite index
CREATE INDEX idx_notifications_student_unread_date
  ON notifications (student_id, is_read, created_at DESC);

-- Optimised query: select only needed columns, add LIMIT
SELECT id, notification_type, message, created_at
FROM notifications
WHERE student_id = 1042 AND is_read = FALSE
ORDER BY created_at DESC
LIMIT 20;
```

**Likely computation cost improvement:** From O(N) full scan → O(log N + K) index scan where K is the result set size.

---

### Should You Add Indexes on Every Column?

No. This advice is not effective.

- Every index adds write overhead (INSERT/UPDATE/DELETE must update all indexes)
- Indexes consume disk space
- The query planner may choose a suboptimal index if too many exist
- Only index columns that appear in WHERE, ORDER BY, or JOIN clauses in frequent queries

---

### Query: Students Who Got a Placement Notification in the Last 7 Days

```sql
SELECT DISTINCT s.id, s.name, s.email
FROM students s
JOIN notifications n ON n.student_id = s.id
WHERE n.notification_type = 'Placement'
  AND n.created_at >= NOW() - INTERVAL '7 days';
```

---

## Stage 4

### Problem

Notifications are fetched on every page load for every student. With 50,000 concurrent students, the DB receives 50,000 queries per page load cycle, causing high latency and degraded UX.

---

### Solutions and Tradeoffs

#### Strategy 1: In-Memory Caching (Redis)

Cache the notification list per student with a TTL (e.g., 60 seconds).

```
GET /api/notifications → check Redis cache → if miss, query DB → store in Redis → return
```

**Tradeoffs:**
- Pro: Dramatically reduces DB load; sub-millisecond reads from cache
- Con: Stale data for up to TTL seconds; cache invalidation complexity when new notifications arrive
- Con: Additional infrastructure (Redis instance)

**Cache invalidation:** When a new notification is inserted for a student, delete their cache key so the next request fetches fresh data.

#### Strategy 2: Pagination

Instead of fetching all notifications, fetch only the first page (e.g., 20 most recent).

```
GET /api/notifications?page=1&limit=20
```

**Tradeoffs:**
- Pro: Reduces data transferred per request; DB query is faster with LIMIT
- Con: Requires frontend changes; doesn't help if all students load page 1 simultaneously

#### Strategy 3: WebSocket Push (Avoid Polling Entirely)

Push new notifications to connected clients in real-time. The client only fetches the initial list once on login.

**Tradeoffs:**
- Pro: Eliminates repeated page-load queries entirely
- Con: Requires persistent connections; more complex server infrastructure (Socket.IO, connection management)

#### Strategy 4: Read Replicas

Route all read queries to a PostgreSQL read replica.

**Tradeoffs:**
- Pro: Offloads read traffic from primary DB; no application logic change needed
- Con: Replication lag means slightly stale data; additional infrastructure cost

---

### Recommended Combined Approach

1. Redis cache with 30s TTL per student (handles burst traffic)
2. Pagination (limit 20 per page)
3. WebSocket push for real-time new notifications (invalidates cache on arrival)
4. Read replica for DB reads

---

## Stage 5

### Shortcomings of the Current Implementation

```python
function notify_all(student_ids: array, message: string):
    for student_id in student_ids:
        send_email(student_id, message)   # calls Email API
        save_to_db(student_id, message)   # DB insert
        push_to_app(student_id, message)  # real-time push
```

1. **Sequential processing** — 50,000 students processed one by one. At even 10ms per student, this takes 500 seconds (8+ minutes).
2. **No fault tolerance** — if `send_email` fails at student 200, the loop stops. Students 201–50,000 get nothing.
3. **Tight coupling** — email, DB write, and push are all in the same synchronous loop. One slow operation blocks all others.
4. **No retry mechanism** — failed emails are silently lost.
5. **DB bottleneck** — 50,000 individual INSERT statements instead of a bulk insert.

---

### What Happens When send_email Fails at Student 200?

With the current code, the exception propagates and the loop exits. Students 201–50,000 never receive the notification. There is no record of which students were notified and which were not.

---

### Should DB Save and Email Happen Together?

No. They should be decoupled.

- The DB insert is fast and reliable — it should happen immediately and independently.
- Email delivery is slow and depends on an external API that can fail.
- Coupling them means a failed email prevents the DB record from being created, which breaks the in-app notification as well.

---

### Redesigned Approach: Message Queue + Worker Pool

```
notify_all(student_ids, message)
    │
    ├─ bulk_insert_to_db(student_ids, message)   ← fast, atomic, immediate
    │
    └─ enqueue_jobs(student_ids, message)        ← push jobs to message queue (e.g. Redis Queue / RabbitMQ)
                                                    returns immediately

Worker Pool (N parallel workers):
    dequeue job → send_email(student_id, message)
                → push_to_app(student_id, message)
                → on failure: retry up to 3 times with exponential backoff
                → on permanent failure: move to dead-letter queue for manual review
```

---

### Revised Pseudocode

```python
function notify_all(student_ids: array, message: string):
    # Step 1: Bulk insert all notifications to DB atomically
    bulk_save_to_db(student_ids, message)

    # Step 2: Enqueue email + push jobs (non-blocking)
    for student_id in student_ids:
        enqueue({
            "type": "notify",
            "student_id": student_id,
            "message": message,
            "retries": 0
        })

# Worker (runs in parallel, N workers)
function process_job(job):
    try:
        send_email(job.student_id, job.message)
        push_to_app(job.student_id, job.message)
        mark_job_complete(job)
    except Exception as e:
        if job.retries < 3:
            requeue(job, delay=exponential_backoff(job.retries))
        else:
            move_to_dead_letter_queue(job)
            log_failure(job, e)
```

**Benefits:**
- DB insert is immediate and never blocked by email failures
- Email failures are retried automatically
- 50,000 jobs processed in parallel by N workers (e.g., 100 workers = ~500 batches)
- Failed jobs are tracked in a dead-letter queue for review
- The API returns instantly — no timeout waiting for 50,000 emails

---

## Stage 6

### Priority Inbox Algorithm

Priority is determined by two factors:
1. **Type weight:** Placement (3) > Result (2) > Event (1)
2. **Recency:** More recent notifications rank higher within the same type

**Score formula:**
```
priorityScore = typeWeight × 10^13 + timestampMilliseconds
```

Multiplying by 10^13 ensures type always dominates recency — a newer Event will never outrank an older Placement.

### Finding Top N Efficiently

**Approach used:** Partial selection sort (O(N × K) where K = top N requested)

For small N (10, 15, 20) relative to total notifications, this avoids a full O(N log N) sort.

**Maintaining Top N as New Notifications Arrive:**

Use a **min-heap of size N**:
- The heap always holds the current top N notifications
- When a new notification arrives, compute its score
- If score > heap minimum → pop the minimum, push the new notification
- This gives O(log N) per new notification insertion vs O(N log N) for a full re-sort

```javascript
// Conceptual min-heap maintenance
function updateTopN(heap, newNotification, n) {
  const score = computeScore(newNotification);
  if (heap.size < n) {
    heap.push(newNotification, score);
  } else if (score > heap.peekMinScore()) {
    heap.pop();
    heap.push(newNotification, score);
  }
}
```

This ensures the priority inbox stays up-to-date in real-time with O(log N) cost per new notification.

### Implementation

See `notification_app_be/src/service/notificationService.js` for the full working implementation.

**API endpoint:**
```
GET /api/notifications/priority?n=10
```

Returns the top N notifications sorted by priority score (type weight + recency).
