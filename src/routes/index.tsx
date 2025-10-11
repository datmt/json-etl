import { createFileRoute } from "@tanstack/react-router"
import React from "react";
import ETLPage from "./elt";

export const Route = createFileRoute("/")({
  component: ETLPage,
});
