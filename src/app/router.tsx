import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  type RouteComponent,
  redirect,
} from "@tanstack/react-router";
import AddonsPage from "@/app/AddonsPage";
import { ConsoleBannersPage, TenantBannersPage } from "@/app/BannersPage";
import BillingPage from "@/app/BillingPage";
import BookingFormPage from "@/app/BookingFormPage";
import BookingsPage from "@/app/BookingsPage";
import CalendarPage from "@/app/CalendarPage";
import CheckinPage from "@/app/CheckinPage";
import ConsoleAuditPage from "@/app/ConsoleAuditPage";
import ConsoleBookingsPage from "@/app/ConsoleBookingsPage";
import ConsoleDomainsPage from "@/app/ConsoleDomainsPage";
import ConsoleOverviewPage from "@/app/ConsoleOverviewPage";
import ConsolePayoutsPage from "@/app/ConsolePayoutsPage";
import ConsoleSettingsPage from "@/app/ConsoleSettingsPage";
import ConsolePlansPage from "@/app/ConsolePlansPage";
import ConsoleSettingsPage from "@/app/ConsoleSettingsPage";
import ConsoleSubscriptionsPage from "@/app/ConsoleSubscriptionsPage";
import ConsoleTemplatesPage from "@/app/ConsoleTemplatesPage";
import ConsoleTenantsPage from "@/app/ConsoleTenantsPage";
import ConsoleUsersPage from "@/app/ConsoleUsersPage";
import ContentThemePage from "@/app/ContentThemePage";
import DomainsPage from "@/app/DomainsPage";
import FacilitiesPage from "@/app/FacilitiesPage";
import ForgotPasswordPage from "@/app/ForgotPasswordPage";
import InstructorMasterPage from "@/app/InstructorMasterPage";
import InstructorsPage from "@/app/InstructorsPage";
import LoginPage from "@/app/LoginPage";
import OnboardingPage from "@/app/OnboardingPage";
import OwnerOverviewPage from "@/app/OwnerOverviewPage";
import PackagesPage from "@/app/PackagesPage";
import PaymentPage from "@/app/PaymentPage";
import PromosPage from "@/app/PromosPage";
import { ConsolePostsPage, TenantPostsPage } from "@/app/PostsPage";
import RegisterPage from "@/app/RegisterPage";
import ResetPasswordPage from "@/app/ResetPasswordPage";
import ResourcesPage from "@/app/ResourcesPage";
import SettingsPage from "@/app/SettingsPage";
import ReviewsPage from "@/app/ReviewsPage";
import SiteDetailPage from "@/app/SiteDetailPage";
import ShareQRPage from "@/app/ShareQRPage";
import SiteFormPage from "@/app/SiteFormPage";
import SitesPage from "@/app/SitesPage";
import StaffTodayPage from "@/app/StaffTodayPage";
import UsersPage from "@/app/UsersPage";
import VerifyEmailPage from "@/app/VerifyEmailPage";
import { AppLayout } from "@/layout/AppLayout";
import { AuthLayout } from "@/layout/AuthLayout";
import { getAccessToken } from "@/lib/api";
import { homeForRole, type Role, useAuth } from "@/lib/auth";
import { getAuthSnapshot } from "@/lib/auth-snapshot";

/** Guard dasar: wajib memiliki token. */
function requireAuth() {
  if (!getAccessToken()) {
    throw redirect({ to: "/login" });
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
}

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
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
    promo?: string;
  } => {
    const out: { vertical?: string; email?: string; promo?: string } = {};
    if (typeof search.vertical === "string") out.vertical = search.vertical;
    if (typeof search.email === "string") out.email = search.email;
    if (typeof search.promo === "string") out.promo = search.promo;
    return out;
  },
  component: () => (
    <AuthLayout>
      <RegisterPage />
    </AuthLayout>
  ),
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  component: () => (
    <AuthLayout>
      <ForgotPasswordPage />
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
  component: () => (
    <AuthLayout>
      <ResetPasswordPage />
    </AuthLayout>
  ),
});

const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "protected",
  beforeLoad: () => requireAuth(),
  component: AppLayout,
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

const consoleOverviewRoute = consoleLeaf("/console/overview", ConsoleOverviewPage);
const consoleTenantsRoute = consoleLeaf("/console/tenants", ConsoleTenantsPage);
const consoleBookingsRoute = consoleLeaf("/console/bookings", ConsoleBookingsPage);
const consoleBookingDetailRoute = consoleLeaf("/console/bookings/$id", ConsoleBookingDetailPage);
const consoleUsersRoute = consoleLeaf("/console/users", ConsoleUsersPage);
const consoleDomainsRoute = consoleLeaf("/console/domains", ConsoleDomainsPage);
const consolePayoutsRoute = consoleLeaf("/console/payouts", ConsolePayoutsPage);
const consoleAuditRoute = consoleLeaf("/console/audit", ConsoleAuditPage);
const consoleSettingsRoute = consoleLeaf("/console/settings", ConsoleSettingsPage);
const consoleTemplatesRoute = consoleLeaf("/console/templates", ConsoleTemplatesPage);

const overviewRoute = tenantLeaf("/overview", OwnerOverviewPage);
const onboardingRoute = tenantLeaf("/onboarding", OnboardingPage);
const sitesRoute = tenantLeaf("/sites", SitesPage);
const siteNewRoute = tenantLeaf("/sites/new", SiteFormPage);
const siteDetailRoute = tenantLeaf("/sites/$id", SiteDetailPage);
const consolePlansRoute = consoleLeaf("/console/plans", ConsolePlansPage);
const consolePlansRoute = consoleLeaf("/console/plans", ConsolePlansPage);
const consoleSubscriptionsRoute = consoleLeaf("/console/subscriptions", ConsoleSubscriptionsPage);
const consolePostsRoute = consoleLeaf("/console/posts", ConsolePostsPage);
const consoleBannersRoute = consoleLeaf("/console/banners", ConsoleBannersPage);
const consoleSubscriptionsRoute = consoleLeaf("/console/subscriptions", ConsoleSubscriptionsPage);
const siteEditRoute = tenantLeaf("/sites/$id/edit", SiteFormPage);
const consolePlansRoute = consoleLeaf("/console/plans", ConsolePlansPage);
const resourcesRoute = tenantLeaf("/resources", ResourcesPage);
const addonsRoute = tenantLeaf("/addons", AddonsPage);
const facilitiesRoute = tenantLeaf("/facilities", FacilitiesPage);
const instructorsRoute = tenantLeaf("/instructors", InstructorsPage);
const bookingsRoute = tenantLeaf("/bookings", BookingsPage);
const bookingNewRoute = tenantLeaf("/bookings/new", BookingFormPage);
const bookingDetailRoute = tenantLeaf("/bookings/$id", TenantBookingDetailPage);
const bookingEditRoute = tenantLeaf("/bookings/$id/edit", BookingFormPage);
const calendarRoute = tenantLeaf("/calendar", CalendarPage);
const instructorMasterRoute = tenantLeaf("/instructors/master", InstructorMasterPage);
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
const paymentRoute = tenantLeaf("/payment", PaymentPage);
const promosRoute = tenantLeaf("/promos", PromosPage);
const packagesRoute = tenantLeaf("/packages", PackagesPage);
const settingsRoute = tenantLeaf("/settings", SettingsPage);

const todayRoute = staffLeaf("/staff/today", StaffTodayPage);
const staffCalendarRoute = staffLeaf("/staff/calendar", CalendarPage);
const checkinRoute = staffLeaf("/staff/checkin", CheckinPage);
const billingRoute = tenantLeaf("/billing", BillingPage);
const postsRoute = tenantLeaf("/posts", TenantPostsPage);
const bannersRoute = tenantLeaf("/banners", TenantBannersPage);
const shareQRRoute = tenantLeaf("/share-qr", ShareQRPage);
const reviewsRoute = tenantLeaf("/reviews", ReviewsPage);
const billingRoute = tenantLeaf("/billing", BillingPage);
const postsRoute = tenantLeaf("/posts", TenantPostsPage);
const bannersRoute = tenantLeaf("/banners", TenantBannersPage);

const billingRoute = tenantLeaf("/billing", BillingPage);
const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  verifyEmailRoute,
  protectedRoute.addChildren([
    indexRoute,
    consoleRoute.addChildren([
      consoleOverviewRoute,
      consoleTenantsRoute,
      consoleBookingsRoute,
      consoleBookingDetailRoute,
      consoleUsersRoute,
      consoleDomainsRoute,
      consolePayoutsRoute,
      consoleAuditRoute,
      consoleSettingsRoute,
      consoleTemplatesRoute,
    ]),
    tenantRoute.addChildren([
      overviewRoute,
      onboardingRoute,
      sitesRoute,
      consolePlansRoute,
      consoleSubscriptionsRoute,
      consolePostsRoute,
      consoleBannersRoute,
      siteNewRoute,
      siteDetailRoute,
      consolePlansRoute,
      consoleSubscriptionsRoute,
      siteEditRoute,
      resourcesRoute,
      consolePlansRoute,
      addonsRoute,
      facilitiesRoute,
      instructorsRoute,
      bookingsRoute,
      bookingNewRoute,
      bookingDetailRoute,
      bookingEditRoute,
      calendarRoute,
      usersRoute,
      instructorMasterRoute,
      contentRoute,
      domainsRoute,
      paymentRoute,
      promosRoute,
      packagesRoute,
      settingsRoute,
    ]),
    staffRoute.addChildren([todayRoute, staffCalendarRoute, checkinRoute]),
      shareQRRoute,
      reviewsRoute,
    ]),
    staffRoute.addChildren([todayRoute, staffCalendarRoute, checkinRoute]),
      billingRoute,
      postsRoute,
      bannersRoute,
  ]),
]);

export const router = createRouter({ routeTree });
      billingRoute,

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
