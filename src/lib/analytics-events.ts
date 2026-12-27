/** Usage events Roost counts. Browser-sent events must be in CLIENT_EVENTS; leads are recorded by the server. */
export const EVENT_LABEL = {
  search: "Searches",
  filter_use: "Filter changes",
  no_results: "Searches with no results",
  listing_view: "Listing views",
  contact_open: "Contact form opened",
  lead_submit: "Enquiries sent",
  showroom_view: "Dealer showroom views",
  phone_click: "Phone number clicks",
  email_click: "Email clicks",
  listing_save: "Listings saved",
  compare_add: "Added to compare",
  featured_impression: "Featured placement impressions",
} as const;

export type EventName = keyof typeof EVENT_LABEL;
export const CLIENT_EVENTS: EventName[] = ["search", "filter_use", "no_results", "listing_view", "contact_open", "showroom_view", "phone_click", "email_click", "compare_add", "featured_impression"];
