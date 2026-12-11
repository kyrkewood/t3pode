import { useNavigate } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";
import { useGT } from "gt-react";

import { useIncidents } from "../asks/useIncidents";
import { Alert, AlertAction, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";
import { useSidebar } from "../ui/sidebar";

/** Threads that stopped on a shared failure stay in the footer until they are resumed or dismissed. */
export function SidebarIncidentNotice() {
  const gt = useGT();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const { incidents } = useIncidents();
  if (incidents.length === 0) return null;
  const count = incidents.reduce((total, incident) => total + incident.threads.length, 0);
  return (
    <Alert variant="warning">
      <TriangleAlertIcon />
      <AlertTitle>{gt("{count} threads stopped on shared errors", { count })}</AlertTitle>
      <AlertAction>
        <Button
          size="compact"
          onClick={() => {
            if (isMobile) setOpenMobile(false);
            void navigate({ to: "/asks" });
          }}
        >
          {gt("Review")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
