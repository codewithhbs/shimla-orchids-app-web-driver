import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import { PageLoader } from "./components/ui.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";

const pick = (loader, name) =>
  lazy(() => loader().then((m) => ({ default: name ? m[name] : m.default })));
const orders = () => import("./pages/Orders.jsx");
const catalog = () => import("./pages/Catalog.jsx");
const stores = () => import("./pages/Stores.jsx");
const proc = () => import("./pages/Procurement.jsx");
const people = () => import("./pages/People.jsx");
const finance = () => import("./pages/Finance.jsx");
const mkt = () => import("./pages/Marketing.jsx");
const support = () => import("./pages/Support.jsx");
const cms = () => import("./pages/Cms.jsx");
const sys = () => import("./pages/System.jsx");

const enq = () => import("./pages/Enquiries.jsx");
const P = {
  Website: pick(() => import("./pages/Website.jsx")),
  Integrations: pick(() => import("./pages/Integrations.jsx")),
  PartnerApplications: pick(enq, "PartnerApplications"),
  ContactEnquiries: pick(enq, "ContactEnquiries"),
  Orders: pick(orders, "Orders"),
  OrderDetail: pick(orders, "OrderDetail"),
  NewOrder: pick(orders, "NewOrder"),
  Categories: pick(catalog, "Categories"),
  Products: pick(catalog, "Products"),
  ProductEdit: pick(catalog, "ProductEdit"),
  Inventory: pick(() => import("./pages/Inventory.jsx")),
  Stores: pick(stores, "Stores"),
  ServiceAreas: pick(stores, "ServiceAreas"),
  DeliverySlots: pick(stores, "DeliverySlots"),
  Vendors: pick(proc, "Vendors"),
  Suppliers: pick(proc, "Suppliers"),
  PurchaseOrders: pick(proc, "PurchaseOrders"),
  SupplierPayments: pick(proc, "SupplierPayments"),
  Customers: pick(people, "Customers"),
  Drivers: pick(people, "Drivers"),
  Staff: pick(people, "Staff"),
  Roles: pick(people, "Roles"),
  Payments: pick(finance, "Payments"),
  Refunds: pick(finance, "Refunds"),
  Coupons: pick(mkt, "Coupons"),
  Banners: pick(mkt, "Banners"),
  HeroBanners: pick(mkt, "HeroBanners"),
  Broadcast: pick(mkt, "Broadcast"),
  Tickets: pick(support, "Tickets"),
  Reviews: pick(support, "Reviews"),
  Pages: pick(cms, "Pages"),
  Blogs: pick(cms, "Blogs"),
  BlogCategories: pick(cms, "BlogCategories"),
  Faqs: pick(cms, "Faqs"),
  Menus: pick(cms, "Menus"),
  SeoMeta: pick(cms, "SeoMeta"),
  Redirects: pick(cms, "Redirects"),
  Settings: pick(sys, "Settings"),
  Media: pick(sys, "Media"),
  AuditLogs: pick(sys, "AuditLogs"),
  Notifications: pick(sys, "Notifications"),
  Reports: pick(() => import("./pages/Reports.jsx")),
  Onboarding: pick(() => import("./pages/Onboarding.jsx")),
  LocationAccess: pick(() => import("./pages/LocationAccess.jsx")),
  GoogleMaps: pick(() => import("./pages/GoogleMaps.jsx")),
  AppUpdates: pick(() => import("./pages/AppUpdates.jsx")),
  Maintenance: pick(() => import("./pages/Maintenance.jsx")),
  CartReminders: pick(() => import("./pages/CartReminders.jsx")),
  SystemHealth: pick(() => import("./pages/SystemHealth.jsx")),
};

const ROUTES = [
  ["orders", "Orders"],
  ["orders/new", "NewOrder"],
  ["orders/:id", "OrderDetail"],
  ["catalog/categories", "Categories"],
  ["catalog/products", "Products"],
  ["catalog/products/:id", "ProductEdit"],
  ["inventory", "Inventory"],
  ["stores", "Stores"],
  ["service-areas", "ServiceAreas"],
  ["delivery-slots", "DeliverySlots"],
  ["vendors", "Vendors"],
  ["suppliers", "Suppliers"],
  ["purchase-orders", "PurchaseOrders"],
  ["supplier-payments", "SupplierPayments"],
  ["customers", "Customers"],
  ["drivers", "Drivers"],
  ["staff", "Staff"],
  ["roles", "Roles"],
  ["payments", "Payments"],
  ["refunds", "Refunds"],
  ["coupons", "Coupons"],
  ["banners", "Banners"],
  ["broadcast", "Broadcast"],
  ["cart-reminders", "CartReminders"],
  ["tickets", "Tickets"],
  ["reviews", "Reviews"],
  ["cms/pages", "Pages"],
  ["cms/blogs", "Blogs"],
  ["cms/hero-banners", "HeroBanners"],
  ["cms/blog-categories", "BlogCategories"],
  ["cms/faqs", "Faqs"],
  ["cms/menus", "Menus"],
  ["cms/seo", "SeoMeta"],
  ["cms/redirects", "Redirects"],
  ["settings", "Settings"],
  ["settings/google-maps", "GoogleMaps"],
  ["media", "Media"],
  ["audit-logs", "AuditLogs"],
  ["notifications", "Notifications"],
  ["reports", "Reports"],
  ["website", "Website"],
  ["integrations", "Integrations"],
  ["partner-applications", "PartnerApplications"],
  ["enquiries", "ContactEnquiries"],
  ["onboarding", "Onboarding"],
  ["location-access", "LocationAccess"],
  ["app-updates", "AppUpdates"],
  ["maintenance", "Maintenance"],
  ["system-health", "SystemHealth"],
];

function Private({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <PageLoader />;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={ready && user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        element={
          <Private>
            <Layout />
          </Private>
        }
      >
        <Route index element={<Dashboard />} />
        {ROUTES.map(([path, name]) => {
          const C = P[name];
          return (
            <Route
              key={path}
              path={path}
              element={
                <Suspense fallback={<PageLoader />}>
                  <C />
                </Suspense>
              }
            />
          );
        })}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
