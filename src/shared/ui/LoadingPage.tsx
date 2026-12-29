import { HeaderFrame } from './HeaderFrame';

/** 保留頁首，避免換頁時整個畫面閃一下；很快載入完成時不顯示文字。 */
export function LoadingPage() {
  return (
    <>
      <HeaderFrame />
      <p
        role="status"
        className="animate-[fade-in_0.3s_ease-out_0.4s_backwards] p-6 text-center font-bold"
      >
        載入中…
      </p>
    </>
  );
}
