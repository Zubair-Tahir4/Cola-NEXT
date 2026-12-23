export default function Film() {
  return <div aria-hidden className="film absolute inset-0 pointer-events-none">
    {/* Art-directed photographic inserts. The thumb and fingers travel
        separately and meet at the can's silhouette before the match cut. */}
    <div className="grip-haze absolute inset-0" />
    <div className="grip">
      <img src="/grip.webp" className="grip-photo" alt="" fetchPriority="low" />
      <svg viewBox="0 0 1672 941" className="reach">
        <defs>
          <clipPath id="thumb">
            <path d="M1008 488 Q1086 475 1116 522 C1156 590 1191 630 1240 640 Q1488 748 1672 773 V941 H1030 L956 913 L1005 880 V629 Q958 660 943 614 Q933 570 1008 488Z" />
          </clipPath>
          <clipPath id="fingers">
            <path d="M622 518C558 522 522 609 571 645C510 670 542 727 566 736C522 779 554 817 591 836C566 872 583 921 644 909L626 886C661 876 657 838 640 817C680 778 649 750 640 735Q690 690 622 640Q666 587 622 518Z"/>
          </clipPath>
        </defs>
        <image className="thumb" href="/grip.webp" width="1672" height="941" clipPath="url(#thumb)"/>
        <image className="fingers" href="/grip.webp" width="1672" height="941" clipPath="url(#fingers)"/>
      </svg>
    </div>
    <div className="match player"><img src="/player.webp" alt="" fetchPriority="low" /></div>
    <div className="match sip"><img src="/sip.webp" alt="" fetchPriority="low" /></div>
    <div className="film-shade absolute inset-0" />
    <p className="caption over">Last<br/>over.</p>
    <p className="caption drink">First<br/>sip.</p>
  </div>
}
