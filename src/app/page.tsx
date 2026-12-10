import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>또부가</span>
        <h1 className={styles.title}>부부가 함께 쓰는 가계부</h1>
      </header>

      <section className={styles.card}>
        <p className={styles.label}>이번 달 남은 돈</p>
        <p className={`${styles.big} num`}>준비 중</p>
        <p className={styles.sub}>
          급여 입력, 고정지출 체크, 월별 그래프를 차례로 만들 예정이에요.
        </p>
      </section>
    </main>
  );
}
