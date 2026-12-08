# Project implementation rules

- Past Work uses CDN asset pointers, an explicit opening order, and a hidden-item list; retain excluded assets so previous published versions keep loading.
- Past Work website captures are full-page images with top-aligned flipbook previews; preserve the entire image in the zoom viewer so lower sections remain accessible.
- Paperclip project task counts permit authenticated admin reads only; writes stay service-role-only because the table is a trusted sync cache, not browser-editable data.