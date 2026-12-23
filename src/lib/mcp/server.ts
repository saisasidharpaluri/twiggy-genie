import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import {
  addToCartToolInputSchema,
  cancelOrderInputSchema,
  getMenuInputSchema,
  placeOrderToolInputSchema,
  previewOrderInputSchema,
  searchRestaurantsInputSchema,
  trackOrderInputSchema,
  viewCartInputSchema,
} from "@/lib/schemas/mcp";
import { formatMcpError, formatMcpSuccess } from "./format";
import {
  runAddToCart,
  runCancelOrder,
  runGetMenu,
  runPlaceOrder,
  runPreviewOrder,
  runSearchRestaurants,
  runTrackOrder,
  runViewCart,
} from "./tools";

/**
 * Creates a fresh MCP server instance bound strictly to one authenticated user.
 * Never share instances across requests/users — guarantees zero cross-user leakage.
 */
export function createTwiggyMcpServer(user: AuthenticatedUser): McpServer {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  server.registerTool(
    "search_restaurants",
    {
      title: "Search Restaurants",
      description:
        "Search Twiggy restaurants by city, cuisine, rating, price, spice level, delivery ETA, and open status. Respects the authenticated user's diet and allergens.",
      inputSchema: searchRestaurantsInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runSearchRestaurants(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "get_menu",
    {
      title: "Get Restaurant Menu",
      description:
        "Retrieve a restaurant's menu (e.g., R001) annotated with diet/allergen safety flags, spice levels, prices, prep times, and delivery ETAs.",
      inputSchema: getMenuInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runGetMenu(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "add_to_cart",
    {
      title: "Add Dish To Cart",
      description:
        "Add a dish (e.g., D0001) and quantity to the user's cart. Strictly enforced in code: blocks closed restaurants, diet violations, and allergen conflicts.",
      inputSchema: addToCartToolInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runAddToCart(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "view_cart",
    {
      title: "View Cart",
      description:
        "Inspect the authenticated user's active cart items, subtotal, delivery fee, tax, total, ETA, and budget warnings.",
      inputSchema: viewCartInputSchema.shape,
    },
    async () => {
      try {
        const { summary, data } = await runViewCart(user);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "preview_order",
    {
      title: "Preview Order",
      description:
        "Generate an itemized order summary and server-issued confirmationId (valid 10 minutes, single use). Must be called before place_order. Flags orders above ₹2,000 for explicit second confirmation.",
      inputSchema: previewOrderInputSchema.shape,
    },
    async () => {
      try {
        const { summary, data } = await runPreviewOrder(user);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "place_order",
    {
      title: "Place Order",
      description:
        "Place the user's current cart as a live order. NEVER succeeds without a valid, unexpired, unused confirmationId from preview_order matching the unchanged cart. Orders above ₹2,000 also require highValueConfirmed: true after explicit second user approval.",
      inputSchema: placeOrderToolInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runPlaceOrder(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "track_order",
    {
      title: "Track Order",
      description:
        "Track an order owned by the authenticated user through PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED.",
      inputSchema: trackOrderInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runTrackOrder(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  server.registerTool(
    "cancel_order",
    {
      title: "Cancel Order",
      description:
        "Cancel an order owned by the authenticated user (allowed only before OUT_FOR_DELIVERY).",
      inputSchema: cancelOrderInputSchema.shape,
    },
    async (args) => {
      try {
        const { summary, data } = await runCancelOrder(user, args);
        return formatMcpSuccess(summary, data);
      } catch (err) {
        return formatMcpError(err);
      }
    }
  );

  return server;
}
