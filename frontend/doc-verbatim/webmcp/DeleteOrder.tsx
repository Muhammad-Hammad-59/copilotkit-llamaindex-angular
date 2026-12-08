// Doc: WebMCP "Keep one tool private" (DeleteOrder.tsx), verbatim. React code on the Angular page
// (useFrontendTool from @copilotkit/react-core/v2); deleteOrder() is never defined. Kept outside the
// build; FINDINGS.md minor note.
import { useFrontendTool } from "@copilotkit/react-core/v2";
import { z } from "zod";

export function DeleteOrder() {
  useFrontendTool({
    name: "deleteOrder",
    description: "Delete one of the signed-in user's orders",
    parameters: z.object({ orderId: z.string() }),
    handler: async ({ orderId }) => {
      await deleteOrder(orderId);
      return "Deleted";
    },
    webmcp: false,
  });

  return null;
}
