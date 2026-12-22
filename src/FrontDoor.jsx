import React from "react";
import Advert from "./Advert.jsx";

/* A shop's own address. No question: the advert, then the staff sign-in. Customers
   have a quiet link to the parts list, and the way back to the shop list. */
export default function FrontDoor({ onPick, shop, onChooseShop }) {
  return (
    <Advert name={shop?.name} tagline={shop?.tagline} label="Sign in to the system" onContinue={() => onPick("staff")}>
      <button onClick={() => onPick("customer")} className="mt-4 block w-full text-center text-sm font-semibold text-[#DCEBFA] underline">
        Looking for a part? See the parts list
      </button>
      {onChooseShop && (
        <button onClick={onChooseShop} className="mt-3 block w-full text-center text-xs text-[#9FB3CC]">Choose a different shop</button>
      )}
    </Advert>
  );
}
