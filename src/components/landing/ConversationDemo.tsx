import Image from "next/image";
import { PhoneCallIcon } from "@/icons";
import styles from "./landing.module.css";

export default function ConversationDemo({ replay }: { replay: number }) {
  return (
    <div key={replay} className={replay ? styles.playing : undefined}>
      <div className={styles.contact}>
        <Image src="/images/user/user-04.jpg" alt="" width={42} height={42} />
        <div>
          Priya Menon<small>WhatsApp</small>
        </div>
        <span>High interest</span>
      </div>
      <div className={styles.thread}>
        <p>Is the villa in Sector 150 still available?</p>
        <p>
          <b>EstateFlow AI</b>Yes! It’s a 3 BHK with a private garden for ₹1.72
          Cr. Would you like to visit?
        </p>
        <p>Yes, can we come Saturday at 4 pm?</p>
      </div>
      <div className={styles.result}>
        <span>
          <PhoneCallIcon aria-hidden />
        </span>
        <div>
          Site visit requested
          <small>Call Priya to confirm Saturday at 4 pm</small>
        </div>
      </div>
    </div>
  );
}
