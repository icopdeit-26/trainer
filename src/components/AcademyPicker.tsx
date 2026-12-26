"use client";

import { useState } from "react";
import { ACADEMIES } from "@/lib/academies";
import { Chip } from "./fields";

export function AcademyPicker() {
  const [selected, setSelected] = useState(0);
  const academy = ACADEMIES[selected];
  return (
    <div className="picker">
      <div className="chips">
        {ACADEMIES.map(({ code, short }, index) => <Chip key={code} pressed={index === selected} onPress={() => setSelected(index)}>{short}</Chip>)}
      </div>
      <div className="box picker-detail" aria-live="polite">
        <h3>{academy.full}</h3>
        <p>{academy.requirement}</p>
      </div>
    </div>
  );
}
