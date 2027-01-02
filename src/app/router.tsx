import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Navigate,
  Outlet,
  type RouteComponent,
  redirect,
  useParams,
} from "@tanstack/react-router";
import AccountSecurityPage from "@/app/AccountSecurityPage";
import AddonsPage from "@/app/AddonsPage";
import AnalyticsPage from "@/app/AnalyticsPage";
import { ConsoleBannersPage, TenantBannersPage } from "@/app/BannersPage";
import BillingPage from "@/app/BillingPage";
import BillingPortalPage from "@/app/BillingPortalPage";
import BookingFormPage from "@/app/BookingFormPage";
import BookingsPage from "@/app/BookingsPage";
import CalendarPage from "@/app/CalendarPage";
import CheckinPage from "@/app/CheckinPage";
import ConsoleAuditPage from "@/app/ConsoleAuditPage";
import ConsoleBookingsPage from "@/app/ConsoleBookingsPage";
import ConsoleDomainsPage from "@/app/ConsoleDomainsPage";
import ConsoleEmailTemplatesPage from "@/app/ConsoleEmailTemplatesPage";
import ConsoleOverviewPage from "@/app/ConsoleOverviewPage";
import ConsolePayoutsPage from "@/app/ConsolePayoutsPage";
import ConsolePlansPage from "@/app/ConsolePlansPage";
import ConsolePlatformSettingsPage from "@/app/ConsolePlatformSettingsPage";
import ConsoleSettingsPage from "@/app/ConsoleSettingsPage";
import ConsoleSubscriptionsPage from "@/app/ConsoleSubscriptionsPage";
import ConsoleTemplatesPage from "@/app/ConsoleTemplatesPage";
import ConsoleTenantsPage from "@/app/ConsoleTenantsPage";
import ConsoleUsersPage from "@/app/ConsoleUsersPage";
import ContentThemePage from "@/app/ContentThemePage";
import CustomersPage from "@/app/CustomersPage";
import DomainsPage from "@/app/DomainsPage";
import EventFormPage from "@/app/EventFormPage";
import EventsPage from "@/app/EventsPage";
import FacilitiesPage from "@/app/FacilitiesPage";
import ForgotPasswordPage from "@/app/ForgotPasswordPage";
import InstructorMasterPage from "@/app/InstructorMasterPage";
import InstructorsPage from "@/app/InstructorsPage";
import InvoicesPage from "@/app/InvoicesPage";
import LoginPage from "@/app/LoginPage";
import OnboardingPage from "@/app/OnboardingPage";
import OpenMatchesPage from "@/app/OpenMatchesPage";
import OwnerOverviewPage from "@/app/OwnerOverviewPage";
import PackagesPage from "@/app/PackagesPage";
import PaymentPage from "@/app/PaymentPage";
import { ConsolePostFormPage, TenantPostFormPage } from "@/app/PostFormPage";
import { ConsolePostsPage, TenantPostsPage } from "@/app/PostsPage";
import PricingRulesPage from "@/app/PricingRulesPage";
import PromosPage from "@/app/PromosPage";
import RegisterPage from "@/app/RegisterPage";
import ResetPasswordPage from "@/app/ResetPasswordPage";
import ResourcesPage from "@/app/ResourcesPage";
import ReviewsPage from "@/app/ReviewsPage";
import SettingsPage from "@/app/SettingsPage";
import ShareQRPage from "@/app/ShareQRPage";
import SiteDetailPage from "@/app/SiteDetailPage";
import SiteFormPage from "@/app/SiteFormPage";
import SitesPage from "@/app/SitesPage";
import StaffTodayPage from "@/app/StaffTodayPage";
import TwoFactorPage from "@/app/TwoFactorPage";
import UsersPage from "@/app/UsersPage";
import VerifyEmailPage from "@/app/VerifyEmailPage";
import WebhooksPage from "@/app/WebhooksPage";
import { AppLayout } from "@/layout/AppLayout";
import { AuthLayout } from "@/layout/AuthLayout";
import { getAccessToken } from "@/lib/api";
import { homeForRole, type Role, useAuth } from "@/lib/auth";
import { getAuthSnapshot } from "@/lib/auth-snapshot";
import { RouteErrorState, RouteNotFoundState } from "@/shared/RouteState";

/** Guard dasar: wajib memiliki token. */
function requireAuth() {
  if (!getAccessToken()) {
    const next =
      typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "";
    const safeNext =
      next.startsWith("/") && !next.startsWith("//") && next !== "/login" ? next : "";
    throw redirect({ to: "/login", search: safeNext ? { next: safeNext } : undefined });
  }
}

/** Guard role: token ada + role cocok dengan area. */
function requireRole(roles: Role[]) {
  requireAuth();
  const { user } = getAuthSnapshot();
  if (!user) {
    throw redirect({ to: "/login" });
  }
  if (!roles.includes(user.role)) {
    throw redirect({ to: homeForRole(user.role) });
  }
  if (
    user.role === "owner" &&
    user.tenant_status === "pending_payment" &&
    typeof window !== "undefined" &&
    !window.location.pathname.startsWith("/billing/portal")
  ) {
    throw redirect({ to: "/billing/portal" });
  }
}

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search: Record<string, unknown>): { next?: string; email?: string } => {
    const out: { next?: string; email?: string } = {};
    const raw = typeof search.next === "string" ? search.next : "";
    if (raw.startsWith("/") && !raw.startsWith("//")) out.next = raw;
    if (typeof search.email === "string" && search.email.trim()) out.email = search.email.trim();
    return out;
  },
  component: () => (
    <AuthLayout>
      <LoginPage />
    </AuthLayout>
  ),
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/register",
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    vertical?: string;
    email?: string;
    plan?: string;
    cycle?: "monthly" | "annual";
    next?: string;
  } => {
    const out: {
      vertical?: string;
      email?: string;
      plan?: string;
      cycle?: "monthly" | "annual";
      next?: string;
    } = {};
    if (typeof search.vertical === "string") out.vertical = search.vertical;
    if (typeof search.email === "string") out.email = search.email;
    if (typeof search.plan === "string" && search.plan.trim()) {
      out.plan = search.plan.trim().toLowerCase();
    }
    if (search.cycle === "annual" || search.cycle === "monthly") out.cycle = search.cycle;
    if (
      typeof search.next === "string" &&
      search.next.startsWith("/") &&
      !search.next.startsWith("//")
    ) {
      out.next = search.next;
    }
    return out;
  },
  component: RegisterPage,
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  component: ForgotPasswordPage,
});

const twoFactorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/two-factor",
  component: () => (
    <AuthLayout>
      <TwoFactorPage />
    </AuthLayout>
  ),
});

const verifyEmailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/verify-email",
  validateSearch: (search: Record<string, unknown>): { token?: string } => {
    const out: { token?: string } = {};
    if (typeof search.token === "string") out.token = search.token;
    return out;
  },
  component: () => (
    <AuthLayout>
      <VerifyEmailPage />
    </AuthLayout>
  ),
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-password",
  validateSearch: (search: Record<string, unknown>): { token?: string } => {
    const out: { token?: string } = {};
    if (typeof search.token === "string") out.token = search.token;
    return out;
  },
  component: ResetPasswordPage,
});

const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "protected",
  beforeLoad: () => requireAuth(),
  component: AppLayout,
});
const devStateRoutes = import.meta.env.DEV
  ? [
      createRoute({
        getParentRoute: () => protectedRoute,
        path: "/dev/states",
        component: lazyRouteComponent(() => import("@/app/DevStatePreview")),
      }),
    ]
  : [];
const accountSecurityRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: "/account/security",
  component: AccountSecurityPage,
});
const pricingRulesRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: "/pricing-rules",
  beforeLoad: () => requireRole(["owner", "staff"]),
  component: PricingRulesPage,
});

const consoleRoute = createRoute({
  getParentRoute: () => protectedRoute,
  id: "console",
  beforeLoad: () => requireRole(["superadmin"]),
  component: () => <Outlet />,
});

const tenantRoute = createRoute({
  getParentRoute: () => protectedRoute,
  id: "tenant",
  beforeLoad: () => requireRole(["owner"]),
  component: () => <Outlet />,
});

const staffRoute = createRoute({
  getParentRoute: () => protectedRoute,
  id: "staff",
  beforeLoad: () => requireRole(["staff"]),
  component: () => <Outlet />,
});

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading)
    return <p className="p-6 text-sm text-inkSecondary dark:text-darkSecondary">Memuat…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homeForRole(user.role)} replace />;
}

const indexRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: "/",
  component: HomeRedirect,
});

function consoleLeaf<TPath extends string>(path: TPath, component: RouteComponent) {
  return createRoute({ getParentRoute: () => consoleRoute, path, component });
}
function tenantLeaf<TPath extends string>(path: TPath, component: RouteComponent) {
  return createRoute({ getParentRoute: () => tenantRoute, path, component });
}
function staffLeaf<TPath extends string>(path: TPath, component: RouteComponent) {
  return createRoute({ getParentRoute: () => staffRoute, path, component });
}

function parseBookingSearch(search: Record<string, unknown>): { booking?: string } {
  return typeof search.booking === "string" && search.booking.trim()
    ? { booking: search.booking.trim() }
    : {};
}

const consoleOverviewRoute = consoleLeaf("/console/overview", ConsoleOverviewPage);
const consoleTenantsRoute = consoleLeaf("/console/tenants", ConsoleTenantsPage);
const consoleBookingsRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: "/console/bookings",
  validateSearch: parseBookingSearch,
  component: ConsoleBookingsPage,
});
const consoleUsersRoute = consoleLeaf("/console/users", ConsoleUsersPage);
const consoleDomainsRoute = consoleLeaf("/console/domains", ConsoleDomainsPage);
const consolePayoutsRoute = consoleLeaf("/console/payouts", ConsolePayoutsPage);
const consoleAuditRoute = consoleLeaf("/console/audit", ConsoleAuditPage);
const consoleSettingsRoute = consoleLeaf("/console/settings", ConsoleSettingsPage);
const consolePlatformSettingsRoute = consoleLeaf(
  "/console/platform-settings",
  ConsolePlatformSettingsPage,
);
const consoleTemplatesRoute = consoleLeaf("/console/templates", ConsoleTemplatesPage);
const consolePlansRoute = consoleLeaf("/console/plans", ConsolePlansPage);
const consoleSubscriptionsRoute = consoleLeaf("/console/subscriptions", ConsoleSubscriptionsPage);
const consolePostsRoute = consoleLeaf("/console/posts", ConsolePostsPage);
const consolePostNewRoute = consoleLeaf("/console/posts/new", ConsolePostFormPage);
const consolePostEditRoute = consoleLeaf("/console/posts/$id/edit", ConsolePostFormPage);
const consoleBannersRoute = consoleLeaf("/console/banners", ConsoleBannersPage);
const consoleEmailTemplatesRoute = consoleLeaf(
  "/console/email-templates",
  ConsoleEmailTemplatesPage,
);

const overviewRoute = tenantLeaf("/overview", OwnerOverviewPage);
const analyticsRoute = tenantLeaf("/analytics", AnalyticsPage);
const onboardingRoute = tenantLeaf("/onboarding", OnboardingPage);
const sitesRoute = tenantLeaf("/sites", SitesPage);
const siteNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sites/new",
  beforeLoad: () => {
    requireAuth();
    requireRole(["owner"]);
  },
  errorComponent: RouteErrorState,
  component: SiteFormPage,
});
const siteDetailRoute = tenantLeaf("/sites/$id", SiteDetailPage);
function SiteEditRedirect() {
  const { id } = useParams({ strict: false }) as { id: string };
  return (
    <Navigate to="/sites/$id" params={{ id }} search={{ edit: "identity" } as never} replace />
  );
}
const siteEditRoute = tenantLeaf("/sites/$id/edit", SiteEditRedirect);
const resourcesRoute = tenantLeaf("/resources", ResourcesPage);
const addonsRoute = tenantLeaf("/addons", AddonsPage);
const facilitiesRoute = tenantLeaf("/facilities", FacilitiesPage);
const instructorsRoute = tenantLeaf("/instructors", InstructorsPage);
const instructorMasterRoute = tenantLeaf("/instructors/master", InstructorMasterPage);
const bookingsRoute = createRoute({
  getParentRoute: () => tenantRoute,
  path: "/bookings",
  validateSearch: parseBookingSearch,
  component: BookingsPage,
});
const bookingNewRoute = tenantLeaf("/bookings/new", BookingFormPage);
const bookingEditRoute = tenantLeaf("/bookings/$id/edit", BookingFormPage);
const calendarRoute = tenantLeaf("/calendar", CalendarPage);
const usersRoute = tenantLeaf("/users", UsersPage);
const contentRoute = createRoute({
  getParentRoute: () => tenantRoute,
  path: "/content",
  validateSearch: (search: Record<string, unknown>): { section?: string } => {
    if (typeof search.section === "string") return { section: search.section };
    return {};
  },
  component: ContentThemePage,
});
const domainsRoute = tenantLeaf("/domains", DomainsPage);
const openMatchesRoute = tenantLeaf("/open-matches", OpenMatchesPage);
const eventsRoute = tenantLeaf("/events", EventsPage);
const eventNewRoute = tenantLeaf("/events/new", EventFormPage);
const eventEditRoute = tenantLeaf("/events/$id/edit", EventFormPage);
const paymentRoute = tenantLeaf("/payment", PaymentPage);
const invoicesRoute = tenantLeaf("/invoices", InvoicesPage);
const promosRoute = tenantLeaf("/promos", PromosPage);
const customersRoute = createRoute({
  getParentRoute: () => tenantRoute,
  path: "/customers",
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === "string" && search.q.trim() ? { q: search.q.trim() } : {},
  component: CustomersPage,
});
const packagesRoute = tenantLeaf("/packages", PackagesPage);
const settingsRoute = tenantLeaf("/settings", SettingsPage);
const billingRoute = tenantLeaf("/billing", BillingPage);
const billingPortalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/billing/portal",
  validateSearch: (
    search: Record<string, unknown>,
  ): { plan?: string; cycle?: "monthly" | "annual" } => {
    const out: { plan?: string; cycle?: "monthly" | "annual" } = {};
    if (typeof search.plan === "string" && search.plan.trim()) {
      out.plan = search.plan.trim().toLowerCase();
    }
    if (search.cycle === "annual" || search.cycle === "monthly") {
      out.cycle = search.cycle;
    }
    return out;
  },
  beforeLoad: () => {
    requireAuth();
    requireRole(["owner", "superadmin"]);
  },
  component: BillingPortalPage,
});
const webhooksRoute = tenantLeaf("/webhooks", WebhooksPage);
const postsRoute = tenantLeaf("/posts", TenantPostsPage);
const postNewRoute = tenantLeaf("/posts/new", TenantPostFormPage);
const postEditRoute = tenantLeaf("/posts/$id/edit", TenantPostFormPage);
const bannersRoute = tenantLeaf("/banners", TenantBannersPage);
const shareQRRoute = tenantLeaf("/share-qr", ShareQRPage);
const reviewsRoute = tenantLeaf("/reviews", ReviewsPage);

const todayRoute = staffLeaf("/staff/today", StaffTodayPage);
const staffAnalyticsRoute = staffLeaf("/staff/analytics", AnalyticsPage);
const staffCalendarRoute = staffLeaf("/staff/calendar", CalendarPage);
const checkinRoute = staffLeaf("/staff/checkin", CheckinPage);

const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  forgotPasswordRoute,
  twoFactorRoute,
  resetPasswordRoute,
  verifyEmailRoute,
  billingPortalRoute,
  siteNewRoute,
  protectedRoute.addChildren([
    ...devStateRoutes,
    indexRoute,
    accountSecurityRoute,
    pricingRulesRoute,
    consoleRoute.addChildren([
      consoleOverviewRoute,
      consoleTenantsRoute,
      consoleBookingsRoute,
      consoleUsersRoute,
      consoleDomainsRoute,
      consolePayoutsRoute,
      consoleAuditRoute,
      consoleSettingsRoute,
      consolePlatformSettingsRoute,
      consoleTemplatesRoute,
      consolePlansRoute,
      consoleSubscriptionsRoute,
      consolePostsRoute,
      consolePostNewRoute,
      consolePostEditRoute,
      consoleBannersRoute,
      consoleEmailTemplatesRoute,
    ]),
    tenantRoute.addChildren([
      overviewRoute,
      analyticsRoute,
      onboardingRoute,
      sitesRoute,
      siteDetailRoute,
      siteEditRoute,
      resourcesRoute,
      addonsRoute,
      facilitiesRoute,
      instructorsRoute,
      instructorMasterRoute,
      bookingsRoute,
      bookingNewRoute,
      bookingEditRoute,
      calendarRoute,
      usersRoute,
      contentRoute,
      domainsRoute,
      openMatchesRoute,
      eventsRoute,
      eventNewRoute,
      eventEditRoute,
      paymentRoute,
      invoicesRoute,
      promosRoute,
      customersRoute,
      packagesRoute,
      settingsRoute,
      billingRoute,
      webhooksRoute,
      postsRoute,
      postNewRoute,
      postEditRoute,
      bannersRoute,
      shareQRRoute,
      reviewsRoute,
    ]),
    staffRoute.addChildren([todayRoute, staffAnalyticsRoute, staffCalendarRoute, checkinRoute]),
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultErrorComponent: RouteErrorState,
  defaultNotFoundComponent: RouteNotFoundState,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
