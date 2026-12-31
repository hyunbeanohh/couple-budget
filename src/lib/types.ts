/** 가계부를 쓰는 두 사람. "me"는 남편, "wife"는 아내 역할이다. */
export type Person = "me" | "wife";

/** 고정지출을 내는 사람. 둘이 같이 내면 "joint". */
export type Payer = Person | "joint";

/** shared: 둘 다 보기, private: 나만 보기 (상대에게 내역·금액·합계 모두 숨김) */
export type Visibility = "shared" | "private";

export type TxType = "expense" | "income";

export type CategoryId = "food" | "eat" | "home" | "car" | "med" | "gift" | "etc";

export interface Category {
  id: CategoryId;
  name: string;
  /** 아이콘 자리에 쓰는 한 글자 */
  short: string;
  color: string;
}

/** 직접 만들어 쓰는 수입 분류. 두 사람이 함께 쓴다 */
export interface IncomeCategory {
  id: string;
  name: string;
  color: string;
}

/** 지난 기간에 체크한 입금·납부 한 건 */
export interface PastCheck {
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  by?: Person | null;
}

export interface Income {
  id: string;
  owner: Person;
  name: string;
  amount: number;
  /** 매월 급여일 (1~31) */
  day: number;
  received: boolean;
  /** 입금 체크한 날짜 (YYYY-MM-DD, 이전 버전은 M/D) */
  recvDate?: string | null;
  past?: PastCheck[];
}

export interface FixedExpense {
  id: string;
  name: string;
  /** 매월 예상 금액 */
  amount: number;
  /** 매월 납부일 (1~31) */
  day: number;
  payer: Payer;
  /** 관리비·통신비처럼 매달 금액이 바뀌는 항목 */
  varies: boolean;
  paid: boolean;
  /** 금액 변동 항목을 체크할 때 입력한 실제 금액 */
  actual?: number | null;
  paidBy?: Person | null;
  /** 납부 체크한 날짜 (YYYY-MM-DD, 이전 버전은 M/D) */
  paidOn?: string | null;
  past?: PastCheck[];
  /** "다음 달부터 삭제"를 고른 항목 */
  endNext?: boolean;
  /** 삭제한 항목을 보여 줄 마지막 날 (YYYY-MM-DD). 지난 납부 기록 때문에 줄은 남겨 둔다 */
  endsOn?: string | null;
}

export interface Transaction {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  type: TxType;
  amount: number;
  /** 지출 분류. 수입은 incomeCat을 쓴다 */
  cat: CategoryId;
  /** 수입 분류. 없거나 지운 분류면 "분류 안 함"으로 본다 */
  incomeCat?: string;
  memo: string;
  owner: Person;
  vis: Visibility;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  now: number;
}

export type AssetKind = "cash" | "saving" | "etc" | "loan";

export interface Asset {
  id: string;
  kind: AssetKind;
  name: string;
  owner: Payer;
  amount: number;
  vis: Visibility;
}

export interface Stock {
  id: string;
  name: string;
  qty: number;
  /** 평균 매입가 */
  avg: number;
  /** 현재가 (직접 입력) */
  price: number;
}

/** 지난 달 요약 (통계 그래프용) */
export interface MonthSummary {
  label: string;
  inc: number;
  exp: number;
  /** 월말 순자산 (공개 기준). 기록이 없는 달은 비어 있다 */
  nw?: number;
  /** 진행 중인 이번 달 */
  current?: boolean;
}

export interface NotifSettings {
  due: boolean;
  salary: boolean;
  budget: boolean;
  partner: boolean;
}

export type Budgets = Record<CategoryId, number>;

/** 저장되는 가계부 데이터 */
export interface LedgerData {
  version: 1;
  /** 한 달이 시작되는 날 (1~28) */
  startDay: number;
  /** start 날 아침에 남아 있던 생활비. 이후 잔액은 여기에 기록을 더해 구한다 */
  carry?: { start: string; amount: number };
  incomes: Income[];
  fixed: FixedExpense[];
  tx: Transaction[];
  budgets: Budgets;
  /** 한 번도 고치지 않았으면 비어 있고 기본 분류를 보여 준다 */
  incomeCats?: IncomeCategory[];
  goals: Goal[];
  assets: Asset[];
  stocks: Stock[];
  history: MonthSummary[];
  notif: NotifSettings;
  /** 남편 주식 평가금액 합계를 아내에게 보여줄지 */
  stockShare: boolean;
  /** 아내 화면이 서버에서 받은 주식 합계. 종목은 받지 않는다 */
  stockTotal?: number | null;
}

/** 현재 기간에 한정한 화면용 데이터 */
export interface PeriodData extends LedgerData {
  /** 지난달에서 넘어온 돈 */
  opening: number;
}

export type Theme = "light" | "dark";

/** 기기별 화면 설정 */
export interface Preferences {
  /** 지금 누구 화면으로 보는지 (로그인 전 시연용) */
  viewer: Person;
  /** 금액 가리기 */
  hide: boolean;
  /** null이면 기기 설정을 따른다 */
  theme: Theme | null;
}
