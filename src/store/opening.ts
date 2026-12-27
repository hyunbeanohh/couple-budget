"use client";

import { createContext, useContext } from "react";

/** 로딩 화면이 아직 홈을 가리고 있는지. 홈이 드러날 때 금액을 0원부터 올리는 데 쓴다. */
export const OpeningContext = createContext(false);

export const useOpening = () => useContext(OpeningContext);
