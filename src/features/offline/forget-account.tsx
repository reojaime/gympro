"use client";

import { useEffect } from "react";
import { forgetAccount } from "./forget";

export function ForgetAccount({ userId }: { userId: string }) {
  useEffect(() => forgetAccount(userId), [userId]);
  return null;
}
