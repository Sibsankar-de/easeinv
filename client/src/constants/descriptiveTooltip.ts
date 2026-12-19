const descriptiveTooltip = {
  STOCK_TRACKING:
    "When enabled, the system will track the stock levels of this product. You can set the initial stock quantity and receive notifications when stock is low.",
  PRICE_PER_QUANTITY:
    "Set the selling price for each quantity of the product. This allows you to manage pricing based on different quantity breaks, such as offering discounts for bulk purchases.",
  PRODUCT_IMAGE:
    "Product images will be displayed in your online store. Not applicable for local stores.",
  CLIENT_SIDE_API_REQUESTS:
    "Enabling this option allows API requests to be made directly from the client-side (browsers). This is useful for scenarios where you want to allow users to interact with your API without going through a server. However, it may expose your API key to the public, so use this option with caution. Also for your privacy and security, currently we are only allowing requests with specific scopes and whitelisted origins. Please make sure to configure the scopes and whitelisted origins properly to avoid any security risks.",
  API_KEY_EXPIRY:
    "If not selected, the expiry date will default to 10 years from the creation date.",
  ALERT_THRESHOLD:
    "The stock level at which a low stock alert will be triggered for this product.",
  EMAIL_ALERT:
    "When enabled, an email notification will be sent to the store managers when stock falls below the threshold.",
  UNIT_GROUPS:
    "Unit groups let you sell this product in alternate units (e.g. packets or cartons) that each represent a fixed quantity of the base unit. During billing, staff can pick the group unit and the quantity will be converted to base units automatically.",
  VARIANTS:
    "Add up to 3 variant options such as Color, Size, or Material. Each combination generates a variant with its own price, stock, and optional image.",
  SEO:
    "Customize how this product appears in search engines and your storefront URL. Defaults are automatically populated from your product details.",
  SHIPPING:
    "Assign shipping profiles to control delivery zones and shipping rates, or allow delivery to all locations.",
  EXTERNAL_CUSTOMER_AUTH:
    "Allows customers to register and sign in via OTP through your external storefront using an API key with the customer:auth scope. Sessions expire after 2 days.",
};

export default descriptiveTooltip;
