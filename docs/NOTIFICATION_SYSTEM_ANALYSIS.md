# Tour Ceylon - Complete Notification System Technical Analysis

**Document Version:** 1.0.0  
**Date:** October 6, 2026  
**Scope:** Frontend Client (`tour-ceylon-client`), Admin & Vendor Portal (`tour-ceylon-admin-vendor-portal-V2`), and Backend Service (`tour-ceylon-server`).

---

## 1. Executive Summary

The Tour Ceylon platform implements a multi-channel notification architecture designed to handle customer alerts, operational business dispatches, and partner/vendor updates:

1. **In-App Client Notifications:** A polling-based notification center in `tour-ceylon-client` anchored in the header navigation bar (`NotificationBell`), presenting travel order status updates (`booking_confirmed`, `booking_cancelled`, `booking_quoted`) with a dedicated `BookingConfirmationPreviewModal`.
2. **Dual-Channel Email Notifications:** Asynchronous background email pipelines powered by FastAPI `BackgroundTasks` and Python `smtplib` inside `tour-ceylon-server`, generating branded HTML emails for travelers, the operations team (`bookings@tourceylon.com`), and assigned drivers.
3. **Vendor & Admin Notification Centers:** A category- and priority-based notification management system designed in `tour-ceylon-admin-vendor-portal-V2`.

> **Status (updated 2026-11-02, NOTIF-1):**  
> The notification modules are on the server's active branch and the trigger is now wired. Every inquiry status change goes through `BookingInquiryService.transition_status`, which calls `NotificationService.create_booking_status_notification` (approval = `quoted`, `converted_to_booking`, and `cancelled`). Admin status changes, vendor status changes and guest cancellations all use this one path, so in-app notifications are created whatever the source of the change. This is covered by `app/tests/test_inquiry_lifecycle.py`. Sections 7 and 8 below describe the earlier, resolved state and are kept for history.

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph Frontend Client ["tour-ceylon-client (Next.js 15)"]
        NB[NotificationBell Component]
        BCM[BookingConfirmationPreviewModal]
        ACP[ApiTokenProvider / Clerk]
        PROXY["Next.js Proxy Route (/api/v1/[...path])"]
        
        NB -- "Polls every 45s (Bearer JWT)" --> PROXY
        NB -- "Click 'booking_confirmed'" --> BCM
        BCM -- "Fetch preview details" --> PROXY
    end

    subgraph Backend Server ["tour-ceylon-server (FastAPI)"]
        ROUTER["Router: /api/v1/notifications"]
        AUTH_DEP["Auth: get_current_user (Clerk JWT)"]
        NOTIF_SVC["NotificationService"]
        NOTIF_REPO["NotificationRepository"]
        INQUIRY_SVC["BookingInquiryService"]
        EMAIL_SVC["EmailProvider (SMTP)"]
        BG_TASKS["FastAPI BackgroundTasks"]
        
        PROXY --> ROUTER
        ROUTER --> AUTH_DEP
        ROUTER --> NOTIF_SVC
        NOTIF_SVC --> NOTIF_REPO
        
        INQUIRY_SVC -- "Status change (e.g., converted_to_booking)" --> NOTIF_SVC
        INQUIRY_SVC -- "Add background email task" --> BG_TASKS
        BG_TASKS --> EMAIL_SVC
    end

    subgraph Database ["PostgreSQL (Supabase)"]
        TBL_NOTIF[("client_notifications Table")]
        TBL_INQUIRY[("booking_inquiries Table")]
        TBL_USERS[("users Table")]
        
        NOTIF_REPO <--> TBL_NOTIF
        TBL_NOTIF -.-> TBL_INQUIRY
        TBL_NOTIF -.-> TBL_USERS
    end

    subgraph External Channels ["External Delivery"]
        EMAIL_CLIENTS["Customer Inbox"]
        ADMIN_DESK["Admin Desk (bookings@tourceylon.com)"]
        DRIVER_INBOX["Assigned Driver Inbox"]
        
        EMAIL_SVC --> EMAIL_CLIENTS
        EMAIL_SVC --> ADMIN_DESK
        EMAIL_SVC --> DRIVER_INBOX
    end
```

---

## 3. Frontend In-App Notification System (`tour-ceylon-client`)

### 3.1 Primary UI Components

#### 1. `NotificationBell.tsx` (`src/components/notifications/NotificationBell.tsx`)
- **Location:** Mounted directly in `src/components/Header.tsx` inside the right-hand utility actions group.
- **Render Condition:** Rendered conditionally only when the user is signed in (`isSignedIn && isLoaded` via Clerk). Non-authenticated users see nothing.
- **Badge Counter:** Renders an indicator badge (`<span className="nav-badge">{unreadCount}</span>`) whenever `unreadCount > 0`.
- **Dropdown State:**
  - Shows skeletons while `isLoading` is true.
  - Shows error recovery CTA ("Could not load travel updates. Retry") on HTTP 500 or network issues.
  - Lists notification cards with:
    - Unread indicator dot (blue circle for unread).
    - `notification.title`
    - `notification.message`
    - `notification.reference` (e.g. `TC-INQ-2026-0014`, rendered in monospace font).
    - Relative time calculation via `date-fns`: `formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })`.
- **Header Action:** Provides a "Mark all read" quick-action button calling `markAllNotificationsRead()`.

#### 2. `BookingConfirmationPreviewModal.tsx` (`src/components/notifications/BookingConfirmationPreviewModal.tsx`)
- **Trigger:** When any notification with `notification.type === "booking_confirmed"` is clicked.
- **Workflow:**
  1. Opens modal drawer with booking reference header.
  2. Queries `GET /api/v1/notifications/{id}/confirmation-preview`.
  3. Displays structured breakdown:
     - **Traveler Details:** Name, email, phone, nationality.
     - **Trip Items:** Title, listing type badge, traveler count, scheduled travel date formatted as `EEEE, MMM do, yyyy`, line-item pricing.
     - **Price Summary:** Currency, Subtotal, and Total amount.
     - **Special Requests:** Customer notes if present.
     - **Next Steps:** Actionable checklist items (e.g., team contact, voucher issuance).
     - **Important Notes:** Operational notices and arrival instructions.
     - **Support Contact:** Direct email and phone links to the concierge desk.

### 3.2 Polling & Lifecycle Mechanism

```typescript
// Initial fetch + 45-second polling interval
useEffect(() => {
  if (!isSignedIn || !isLoaded) return;

  fetchNotifications();
  const interval = setInterval(fetchNotifications, 45000);

  return () => clearInterval(interval);
}, [isSignedIn, isLoaded]);
```

- **Frequency:** Executes every 45,000ms (45 seconds).
- **User Engagement Trigger:** Also refetches on demand when clicking the bell if `notifications.length === 0` or an error was previously encountered.
- **Optimistic State Updates:**
  - Clicking an unread item immediately decrements `unreadCount` locally and sets `isRead = true` before the API call finishes.
  - Clicking "Mark all read" immediately zeroes the badge and updates local state.

### 3.3 Auth Token Propagation & Next.js Proxy

1. **Clerk Integration:** `ApiTokenProvider.tsx` listens for active Clerk sessions and calls `setApiAuthTokenProvider(async () => await getToken())`.
2. **Client Request Wrapper:** `apiRequest()` in `src/lib/api/client.ts` retrieves the token and injects:
   `Authorization: Bearer <clerk_session_jwt>`
3. **Next.js Reverse Proxy Route (`src/app/api/v1/[...path]/route.ts`):**
   - Front-end fetches to `/api/v1/notifications/...` are intercepted by the Next.js server route.
   - Forwards request to `process.env.BACKEND_URL` (`http://127.0.0.1:8000/api/v1`).
   - Automatically handles trailing slash fallbacks (retries with/without trailing slash on 404/307).
   - Preserves `authorization` and `content-type` headers.

### 3.4 Frontend API Client Interface

Defined in `src/lib/api/services.ts` and `src/lib/api/types.ts`:

```typescript
export interface ClientNotification {
  id: string;
  type: "booking_confirmed" | "booking_cancelled" | "booking_quoted";
  title: string;
  message: string;
  reference: string | null;
  bookingInquiryId: string | null;
  isRead: boolean;
  createdAt: string;
  payload: Record<string, any>;
}

export interface ClientNotificationListResponse {
  items: ClientNotification[];
  unreadCount: number;
  total: number;
}
```

Methods:
- `getMyNotifications(limit = 20, offset = 0): Promise<ClientNotificationListResponse>`
- `markNotificationRead(notificationId: string): Promise<ClientNotification>`
- `markAllNotificationsRead(): Promise<{ message: string; updated_count: number }>`
- `getNotificationConfirmationPreview(notificationId: string): Promise<BookingConfirmationPreview>`

---

## 4. Backend Architecture (`tour-ceylon-server`)

### 4.1 Database Layer (`client_notifications` table)

The database table is deployed on PostgreSQL/Supabase:

| Column Name | Type | Constraints / Modifiers | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, default `gen_random_uuid()` | Unique Notification ID |
| `user_id` | `UUID` | Foreign Key (`users.id`), nullable, index | Associated registered user ID |
| `recipient_email` | `VARCHAR` | NOT NULL, index | Lowercase email of the customer |
| `type` | `VARCHAR / ENUM` | NOT NULL (`notification_type_enum`) | `booking_confirmed`, `booking_cancelled`, `booking_quoted` |
| `title` | `VARCHAR` | NOT NULL | Headline text displayed on card |
| `message` | `TEXT` | NOT NULL | Body message text |
| `booking_inquiry_id` | `UUID` | Foreign Key (`booking_inquiries.id`), nullable, index | Linked booking inquiry |
| `reference` | `VARCHAR` | Nullable | Booking reference code (e.g. `TC-INQ-...`) |
| `payload` | `JSON / JSONB` | NOT NULL, default `{}` | Serialized preview metadata (totals, currency, customer snapshot) |
| `is_read` | `BOOLEAN` | NOT NULL, default `FALSE`, index | Read status flag |
| `read_at` | `TIMESTAMP` | Nullable | Timestamp when marked as read |
| `created_at` | `TIMESTAMP` | NOT NULL, default `now()` | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NOT NULL, default `now()` | Last update timestamp |

### 4.2 User Identity & Dual Matching Mechanism

A standout engineering feature in `NotificationRepository.list_user_notifications` is **hybrid guest/user matching**:

```python
# User can access notifications by user_id OR by matching verified email
user_email = user.email.lower().strip() if user.email else ""

base_filter = or_(
    ClientNotification.user_id == user.id,
    func.lower(ClientNotification.recipient_email) == user_email
)
```

**Why this is critical:**
- Tour Ceylon allows **guest checkout/inquiry creation** without prior account creation.
- When an inquiry status changes (e.g., admin confirms booking), a notification is created with `recipient_email = inquiry.email` and `user_id = None`.
- When the traveler later logs in or creates an account with that email, the system automatically resolves their notifications by email matching!

### 4.3 Notification Lifecycle & Trigger Flow

Notifications are triggered inside `BookingInquiryService.transition_status` (the single place an inquiry status changes; `update_inquiry_status`, the vendor endpoint and the guest cancel all call it):

1. Admin or vendor changes status of `BookingInquiry`:
   - `converted_to_booking` -> Triggers `NotificationType.BOOKING_CONFIRMED`.
   - `cancelled` -> Triggers `NotificationType.BOOKING_CANCELLED`.
   - `quoted` -> Triggers `NotificationType.BOOKING_QUOTED`.
2. **Deduplication Check:**
   `repository.check_duplicate_notification(inquiry.id, notification_type)` ensures duplicate notifications are not sent for the same inquiry and status.
3. **Payload Generation:**
   For `booking_confirmed`, `_build_confirmation_payload(inquiry)` snapshots the pricing, traveler count, and customer name into the `payload` JSON column.
4. **Creation:**
   Persisted into `client_notifications` with `is_read = False`.

### 4.4 Confirmation Preview Builder

When the frontend calls `GET /notifications/{id}/confirmation-preview`:
1. Verifies notification ownership by `user_id` or `recipient_email`.
2. Fetches the underlying `BookingInquiry` with `cart_items`.
3. Normalizes all cart items (safely parses `listingId`, formats `travelDate` string/ISO, parses numbers).
4. Assembles standard customer service contacts (`support@travelreadytours.com`, `+94 77 123 4567`).
5. Injects standard next-steps and advisory notes.
6. Returns typed `BookingConfirmationPreviewResponse`.

---

## 5. Dual Email Notification Pipeline (`email_provider.py`)

In parallel to in-app bell notifications, the backend runs a comprehensive transactional email engine.

### 5.1 Asynchronous Background Execution

FastAPI's `BackgroundTasks` ensures that email generation and SMTP handshakes do not block the HTTP request/response cycle:

```python
# In app/api/v1/booking_inquiries.py or transport.py
background_tasks.add_task(send_inquiry_notification_email, detailed_inquiry)
```

### 5.2 Key Email Notification Types

| Method in `EmailProvider` | Recipient | Trigger Event | Content & Purpose |
|---|---|---|---|
| `send_booking_inquiry_notification` | Admin Desk (`bookings@tourceylon.com`) | New stay/safari/package inquiry submitted | Full traveler dossier, line items, pricing, date range, actions |
| `send_booking_inquiry_customer_confirmation` | Customer | Inquiry submitted | Acknowledgment of inquiry receipt, booking reference, next steps |
| `send_vendor_booking_accepted_email` | Customer | Vendor accepts stay booking | Confirmation notice of room reservation |
| `send_booking_confirmation_online_paid` | Customer | Stripe/online payment success | Official receipt and voucher details |
| `send_booking_confirmation_pay_at_property` | Customer | Pay at property selected | Booking confirmation with check-in payment instructions |
| `send_booking_bank_transfer_instructions` | Customer | Manual bank transfer selected | Company bank account numbers, SWIFT code, upload receipt instructions |
| `send_vendor_new_booking_alert` | Stay Vendor | New booking confirmed for property | Check-in dates, guest count, room type alert |
| `send_transport_booking_notification` | Admin Desk | New transport inquiry created | Route, vehicle type, pickup/drop coordinates, price |
| `send_transport_driver_assignment_notification` | Driver | Admin assigns driver to trip | Pickup date/time, customer contact, pickup/destination directions |
| `send_transport_driver_assigned_customer_email` | Customer | Driver assigned to trip | Driver name, phone number, vehicle model, plate number |

### 5.3 Email Styling & Reliability
- **Responsive HTML Shell:** Rendered using inline CSS tables and luxury serif/gold typography (`#0a1628` navy header, `#c9a961` gold overline, `#fbf7ef` structured item table).
- **Graceful SMTP Fallback:** If `settings.SMTP_HOST` is not configured, operations are logged as warnings without throwing 500 exceptions, allowing local development and testing without SMTP credentials.

---

## 6. Admin & Vendor Portal Notifications (`tour-ceylon-admin-vendor-portal-V2`)

### 6.1 Architecture in Admin Portal
- **Header Bell Drawer (`NotificationCenter.tsx`):**
  - Categorization: `bookings`, `vendors`, `listings`, `payments`, `refunds`, `transport`, `support`, `system`.
  - Severity level badges: `urgent`, `high`, `medium`, `low`.
  - Filter tabs allowing administrators to isolate categories.
  - Action buttons routing directly to entities (e.g. `actionLink: "/bookings"`).
- **Vendor Notifications Page (`VendorNotificationsPage.tsx`):**
  - Dedicated full-page inbox at `/vendor/notifications`.
  - Includes notification preferences toggle (New Bookings, Guest Messages, Payout Updates, Reviews, Marketing).

### 6.2 Planned API Contract
Documented in `APIIntegrationCenter.tsx`:
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `GET /api/notifications/preferences`
- `PATCH /api/notifications/preferences`

---

## 7. Current System Discrepancy & Root Cause Analysis

> **Resolved.** This section describes the state before NOTIF-1. The notification router, service and repository are now on the active branch and the creator is called on every status change (see the status note in section 1).

### 7.1 The Branch Desynchronization
- **Branch `feature/Email-pdf` (Commit `dcdb68c`):** Contains the complete working implementation of:
  - `app/api/v1/notifications.py` (Full routes for list, mark read, mark all read, confirmation preview)
  - `app/models/notification.py` (`ClientNotification` SQLAlchemy model)
  - `app/repositories/notification_repo.py` (`NotificationRepository`)
  - `app/schemas/notification_schema.py` (`Pydantic` schemas with aliases)
  - `app/services/notification_service.py` (`NotificationService` business logic)
- **Branch `master` (Currently running on port 8000):**
  - `app/api/v1/notifications.py` is an unauthenticated stub returning:
    ```python
    @router.get("/")
    def get_notifications(limit: int = 20, offset: int = 0):
        return {"notifications": [], "total": 0, "unread_count": 0}
    ```
  - `app/services/notification_service.py` is empty (`# Placeholder`).
  - `app/repositories/notification_repo.py` does not exist on `master`.

### 7.2 The Response Contract Mismatch
Because the server on `master` returns:
```json
{
  "notifications": [],
  "total": 0,
  "unread_count": 0
}
```
While `tour-ceylon-client` expects:
```json
{
  "items": [],
  "total": 0,
  "unreadCount": 0
}
```
The client receives `response.items === undefined`, resulting in empty notification bell states and potential TypeScript runtime warnings.

---

## 8. Resolution & Integration Blueprint

To make notifications fully operational between `tour-ceylon-client` and `tour-ceylon-server`:

### Step 1: Promote Notification Modules to Server Master
Port the completed files from `origin/feature/Email-pdf` into `master`:
1. `app/models/notification.py` -> Register `ClientNotification` in `app/models/__init__.py`.
2. `app/schemas/notification_schema.py` -> Pydantic schemas with `populate_by_name = True` and camelCase aliases.
3. `app/repositories/notification_repo.py` -> Database queries supporting email and user_id matching.
4. `app/services/notification_service.py` -> Service containing duplicate checks and preview builders.
5. `app/api/v1/notifications.py` -> Endpoints implementing:
   - `GET /api/v1/notifications/`
   - `PATCH /api/v1/notifications/{id}/read`
   - `PATCH /api/v1/notifications/read-all`
   - `GET /api/v1/notifications/{id}/confirmation-preview`
6. `app/services/booking_inquiry_service.py` -> Call `notification_service.create_booking_status_notification()` on inquiry status updates.

### Step 2: Database Migration Check
The database table `client_notifications` already exists in PostgreSQL. Ensure an Alembic migration script is created in `alembic/versions/` so future environments auto-migrate seamlessly.

### Step 3: End-to-End Verification
1. Submit an inquiry from `tour-ceylon-client`.
2. Update inquiry status to `converted_to_booking` via admin API or DB.
3. Open `tour-ceylon-client`:
   - Verify unread count badge increment on the bell.
   - Click bell to view notification card.
   - Click notification card to verify `BookingConfirmationPreviewModal` loads complete booking details.
   - Verify notification is marked read in DB.
