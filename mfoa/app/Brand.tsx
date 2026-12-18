// The wordmark uses opaque white vector lettering. The orange emblem is the
// original logo clipped to its silhouette, independent of browser blend modes.
function Mark({name}:{name:string}){
  return <svg viewBox="246 612 1605 756" aria-hidden="true" className="brand-mark">
    <defs>
      <clipPath id={name+"-emblem"}><path d="M1148 988 Q1145 851 1280 766 L1430 666 Q1560 585 1700 650 Q1840 715 1840 880 L1840 1098 Q1838 1250 1703 1322 Q1567 1396 1436 1314 L1270 1201 Q1148 1120 1148 988Z"/></clipPath>
    </defs>
    <g fill="#fff" fillRule="evenodd">
      <path d="M365 930C355 952 338 949 323 938C303 924 291 943 296 965C302 992 325 976 337 966C356 951 385 981 369 1007C350 1038 291 1045 268 1010C238 968 254 911 285 894C317 876 381 890 365 930Z"/>
      <path d="M399 906C412 885 450 887 442 929C437 954 426 984 451 986C480 990 471 950 470 925C469 882 506 879 517 912C529 946 530 1001 506 1021C483 1042 424 1039 400 1016C379 994 383 934 399 906Z"/>
      <path d="M553 897C571 882 599 890 597 912C595 938 582 970 592 978C603 986 638 976 645 994C654 1017 637 1038 610 1036L565 1034C537 1032 535 1013 538 968C541 929 544 905 553 897Z"/>
      <path d="M627 909C631 885 724 885 739 902C750 914 742 943 729 948L703 949C702 981 716 1030 679 1032C646 1035 658 989 659 948C626 953 621 939 627 909Z"/>
      <path d="M766 906C779 885 817 887 809 929C804 954 793 984 818 986C847 990 838 950 837 925C836 882 873 879 884 912C896 946 897 1001 873 1021C850 1042 791 1039 767 1016C746 994 750 934 766 906Z"/>
      <path d="M910 904C914 884 972 889 989 893C1024 902 1030 950 1006 978L1016 1006C1025 1036 981 1042 972 1015L961 986L952 986C956 1027 947 1032 926 1031C891 1031 903 933 910 904ZM948 940C948 962 978 958 977 939C976 921 949 919 948 940Z"/>
      <path d="M1043 903C1050 884 1124 887 1137 897C1151 909 1140 939 1126 935L1088 931L1086 944C1109 943 1117 937 1123 949C1133 973 1113 969 1086 970L1087 986C1118 988 1144 975 1142 1003C1140 1028 1122 1035 1081 1034C1038 1033 1032 1017 1033 973C1033 940 1037 917 1043 903Z"/>
      <g fontFamily="Oswald, sans-serif" fontWeight="700">
        <text x="265" y="1151" fontSize="78" textLength="879" lengthAdjust="spacingAndGlyphs">Loisirs et divertissements</text>
        <text x="265" y="1249" fontSize="88" textLength="190" lengthAdjust="spacingAndGlyphs">Mfoa</text>
      </g>
    </g>
    <image href="/logo.jpg" width="2048" height="2048" clipPath={"url(#"+name+"-emblem)"}/>
  </svg>
}

export function Logo(){
  return <a className="logo" href="/" aria-label="Culture Parc Mfoa, accueil"><Mark name="header"/></a>
}

export function Welcome(){
  return <div className="hero">
    <img className="cover-art" src="/cinema-hd.webp" fetchPriority="high" alt=""/>
    <span className="sr-only">Bienvenue ! Cinéma, jeux, spectacles… Tout ce que vous aimez. Vivez la culture autrement.</span>
    <div className="cover-mobile" aria-hidden="true">
      <strong>Bienvenue !</strong>
      <span>Cinéma, jeux, spectacles…<br/>Tout ce que vous aimez</span>
      <small>Vivez la culture autrement.</small>
    </div>
    <svg aria-hidden="true" className="cover-copy" viewBox="0 58 1600 488">
      <g fill="#ffb20b">
        <text x="818" y="301" fontFamily="Anton, Impact, sans-serif" fontSize="122" textLength="608" lengthAdjust="spacingAndGlyphs">Bienvenue</text>
        <path transform="rotate(19 1484 235)" d="M1467 160H1502L1499 258H1470ZM1469 268H1500V301H1469Z"/>
      </g>
      <text x="819" y="369" fill="white" fontFamily="Oswald, sans-serif" fontWeight="700" fontSize="33" textLength="679" lengthAdjust="spacingAndGlyphs">Cinéma, jeux, spectacles… Tout ce que vous aimez</text>
      <text x="974" y="450" fill="#fbb42a" fontSize="33" fontWeight="450" textLength="380" lengthAdjust="spacingAndGlyphs">Vivez la culture autrement.</text>
    </svg>
  </div>
}
