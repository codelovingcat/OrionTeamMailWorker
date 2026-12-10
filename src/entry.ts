import { dashboardRedirect } from './lib/dashboardRedirect'

// Leave old query strings, fragments and existing browser sessions on their original origin.
const destination = dashboardRedirect(window.location.hostname, import.meta.env.VITE_MAIL_DASHBOARD_ORIGIN)
if (destination) window.location.replace(destination)
else void import('./main')
