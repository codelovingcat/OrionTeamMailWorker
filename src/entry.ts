import { dashboardRedirect } from './lib/dashboardRedirect'

// Leave old query strings, fragments and existing browser sessions on their original origin.
const destination = dashboardRedirect(window.location.hostname)
if (destination) window.location.replace(destination)
else void import('./main')
