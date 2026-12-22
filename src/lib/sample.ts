import type { LedgerData } from "./types";

/**
 * 처음 열었을 때 보여줄 예시 데이터.
 * 실제 개인 정보가 아니며, 설정 > 데이터 초기화로 언제든 되돌릴 수 있다.
 * 날짜는 2026년 12월 기준이다.
 */
export function createSampleData(): LedgerData {
  return {
    version: 1,
    startDay: 1,
    carry: { start: "2026-12-01", amount: 2_400_000 },
    incomes: [
      { id: "i1", owner: "me", name: "남편 급여", amount: 3_000_000, day: 25, received: false },
      { id: "i2", owner: "wife", name: "아내 급여", amount: 3_000_000, day: 10, received: true, recvDate: "2026-12-10" },
    ],
    fixed: [
      { id: "f1", name: "공동 적금", amount: 1_000_000, day: 1, payer: "joint", varies: false, paid: true, paidBy: "me", paidOn: "2026-12-01" },
      { id: "f2", name: "관리비", amount: 280_000, day: 1, payer: "joint", varies: true, paid: true, actual: 263_400, paidBy: "wife", paidOn: "2026-12-01" },
      { id: "f3", name: "남편 용돈", amount: 400_000, day: 1, payer: "joint", varies: false, paid: true, paidBy: "me", paidOn: "2026-12-01" },
      { id: "f4", name: "정기 후원", amount: 50_000, day: 5, payer: "me", varies: false, paid: true, paidBy: "me", paidOn: "2026-12-05" },
      { id: "f5", name: "보험료(2인)", amount: 210_000, day: 10, payer: "me", varies: false, paid: false },
      { id: "f6", name: "아내 용돈", amount: 400_000, day: 15, payer: "joint", varies: false, paid: false },
      { id: "f7", name: "통신비(2인)", amount: 98_000, day: 15, payer: "wife", varies: true, paid: false },
      { id: "f8", name: "구독(OTT·음악)", amount: 31_000, day: 18, payer: "wife", varies: false, paid: false },
      { id: "f9", name: "대출 이자", amount: 300_000, day: 20, payer: "joint", varies: false, paid: false },
    ],
    tx: [
      { id: "t1", date: "2026-12-01", type: "expense", amount: 142_300, cat: "food", memo: "이마트 장보기", owner: "wife", vis: "shared" },
      { id: "t2", date: "2026-12-01", type: "expense", amount: 24_000, cat: "eat", memo: "치킨 배달", owner: "me", vis: "shared" },
      { id: "t3", date: "2026-12-02", type: "expense", amount: 70_000, cat: "car", memo: "주유", owner: "me", vis: "shared" },
      { id: "t4", date: "2026-12-02", type: "expense", amount: 18_500, cat: "home", memo: "다이소", owner: "wife", vis: "shared" },
      { id: "t5", date: "2026-12-03", type: "expense", amount: 86_400, cat: "food", memo: "쿠팡 장보기", owner: "wife", vis: "shared" },
      { id: "t6", date: "2026-12-02", type: "expense", amount: 9_500, cat: "eat", memo: "점심", owner: "me", vis: "private" },
      { id: "t7", date: "2026-12-03", type: "expense", amount: 15_800, cat: "med", memo: "병원", owner: "wife", vis: "shared" },
      { id: "t8", date: "2026-12-05", type: "expense", amount: 68_000, cat: "eat", memo: "고기집 외식", owner: "me", vis: "shared" },
      { id: "t9", date: "2026-12-06", type: "expense", amount: 100_000, cat: "gift", memo: "축의금", owner: "me", vis: "shared" },
      { id: "t10", date: "2026-12-06", type: "expense", amount: 59_000, cat: "etc", memo: "겨울 니트", owner: "wife", vis: "private" },
      { id: "t11", date: "2026-12-07", type: "expense", amount: 97_200, cat: "food", memo: "마트 장보기", owner: "wife", vis: "shared" },
      { id: "t12", date: "2026-12-08", type: "expense", amount: 5_600, cat: "eat", memo: "커피", owner: "me", vis: "private" },
      { id: "t13", date: "2026-12-08", type: "expense", amount: 65_000, cat: "car", memo: "주유", owner: "me", vis: "shared" },
      { id: "t14", date: "2026-12-09", type: "expense", amount: 32_900, cat: "home", memo: "휴지·세제", owner: "wife", vis: "shared" },
      { id: "t15", date: "2026-12-10", type: "expense", amount: 21_000, cat: "eat", memo: "점심 배달", owner: "wife", vis: "shared" },
    ],
    budgets: { food: 600_000, eat: 300_000, home: 150_000, car: 200_000, med: 100_000, gift: 200_000, etc: 100_000 },
    goals: [
      { id: "g1", name: "여행 자금", target: 3_000_000, now: 1_350_000 },
      { id: "g2", name: "내 집 마련", target: 10_000_000, now: 2_000_000 },
    ],
    assets: [
      { id: "a1", kind: "cash", name: "생활비 통장", owner: "joint", amount: 2_150_000, vis: "shared" },
      { id: "a2", kind: "cash", name: "비상금 통장", owner: "me", amount: 1_500_000, vis: "private" },
      { id: "a8", kind: "cash", name: "비상금", owner: "wife", amount: 900_000, vis: "private" },
      { id: "a3", kind: "saving", name: "공동 적금", owner: "joint", amount: 12_000_000, vis: "shared" },
      { id: "a4", kind: "saving", name: "주택청약", owner: "me", amount: 3_200_000, vis: "shared" },
      { id: "a5", kind: "saving", name: "주택청약", owner: "wife", amount: 2_800_000, vis: "shared" },
      { id: "a6", kind: "etc", name: "보증금", owner: "joint", amount: 100_000_000, vis: "shared" },
      { id: "a7", kind: "loan", name: "대출", owner: "joint", amount: 50_000_000, vis: "shared" },
    ],
    stocks: [
      { id: "s1", name: "예시 종목 A", qty: 30, avg: 61_200, price: 72_500 },
      { id: "s2", name: "예시 ETF B", qty: 120, avg: 18_950, price: 22_410 },
      { id: "s3", name: "예시 종목 C", qty: 25, avg: 48_300, price: 41_850 },
    ],
    history: [
      { label: "7월", inc: 6_000_000, exp: 5_350_000, nw: 66_200_000 },
      { label: "8월", inc: 6_000_000, exp: 5_820_000, nw: 67_000_000 },
      { label: "9월", inc: 7_000_000, exp: 5_410_000, nw: 68_400_000 },
      { label: "10월", inc: 6_000_000, exp: 5_560_000, nw: 69_100_000 },
      { label: "11월", inc: 6_000_000, exp: 5_040_000, nw: 69_600_000 },
    ],
    notif: { due: true, salary: true, budget: true, partner: false },
    stockShare: false,
  };
}
