import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatKolkataDate,
  getKolkataGreeting,
  getKolkataHour,
} from "../src/home/greeting.ts";

describe("Asia/Kolkata greeting helpers", () => {
  it("resolves exact IST hour boundaries including midnight", () => {
    assert.equal(getKolkataHour(new Date("2026-12-27T23:29:00Z")), 4);
    assert.equal(getKolkataHour(new Date("2026-12-27T23:30:00Z")), 5);
    assert.equal(getKolkataHour(new Date("2026-12-28T06:29:00Z")), 11);
    assert.equal(getKolkataHour(new Date("2026-12-28T06:30:00Z")), 12);
    assert.equal(getKolkataHour(new Date("2026-12-28T11:29:00Z")), 16);
    assert.equal(getKolkataHour(new Date("2026-12-28T11:30:00Z")), 17);
    assert.equal(getKolkataHour(new Date("2026-12-28T18:29:00Z")), 23);
    assert.equal(getKolkataHour(new Date("2026-12-28T18:30:00Z")), 0);
  });

  it("maps IST hours to Morning, Afternoon, and Evening greetings", () => {
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-27T23:29:00Z")),
      "Good Evening, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-27T23:30:00Z")),
      "Good Morning, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T06:29:00Z")),
      "Good Morning, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T06:30:00Z")),
      "Good Afternoon, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T11:29:00Z")),
      "Good Afternoon, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T11:30:00Z")),
      "Good Evening, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T18:29:00Z")),
      "Good Evening, Owner",
    );
    assert.equal(
      getKolkataGreeting("Owner", new Date("2026-12-28T18:30:00Z")),
      "Good Evening, Owner",
    );
  });

  it("formats dates in English using Asia/Kolkata timezone", () => {
    assert.equal(
      formatKolkataDate(new Date("2026-12-28T06:00:00Z")),
      "Monday, 28 December 2026",
    );
    // 2026-12-27T20:00:00Z is already Monday 01:30 AM IST on 28 December 2026.
    assert.equal(
      formatKolkataDate(new Date("2026-12-27T20:00:00Z")),
      "Monday, 28 December 2026",
    );
  });
});
