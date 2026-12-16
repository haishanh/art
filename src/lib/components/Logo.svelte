<script lang="ts">
  interface Props {
    height?: number;
  }

  let { height = 26 }: Props = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="300 300 2379 640"
  {height}
  class="art-wordmark"
  aria-hidden="true"
>
  <rect x="350" y="433" width="465" height="477" rx="90" fill="#80AAE7" />
  <rect x="435" y="341" width="454" height="510" rx="90" fill="#F8F0EA" />
  <path
    fill="#29282F"
    fill-rule="evenodd"
    d="M 724 534 C 704 519 678 510 649 510 C 577 510 520 566 520 635 C 520 705 576 760 646 760 C 674 760 699 749 719 729 C 725 749 741 760 760 760 C 784 760 803 744 803 726 C 803 715 798 707 789 697 C 781 687 778 676 778 661 L 778 554 C 778 536 765 522 747 522 C 738 522 730 527 724 534 Z M 649 574 C 615 574 588 601 588 635 C 588 668 615 694 649 694 C 682 694 709 668 709 635 C 709 601 682 574 649 574 Z"
  />
  <g class="wordmark-text">
    <g
      fill="none"
      stroke="currentColor"
      stroke-width="64"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M 965 727 V 545 M 965 609 Q 988 540 1038 543" />
      <path
        transform="translate(53 0)"
        d="M 1126 466 V 663 Q 1126 729 1183 729 Q 1200 729 1213 721 M 1089 550 H 1196"
      />
      <path transform="translate(61 0)" d="M 1300 547 V 728" />
      <path
        transform="translate(61 0)"
        d="M 1434 728 V 506 Q 1434 443 1491 443 Q 1507 443 1519 450 M 1397 550 H 1504"
      />
      <path transform="translate(121 0)" d="M 2016 565 A 93 93 0 1 0 2016 706" />
      <path
        transform="translate(156 0)"
        d="M 2112 466 V 663 Q 2112 729 2169 729 Q 2186 729 2199 721 M 2075 550 H 2182"
      />
      <path
        transform="translate(168 0)"
        d="M 2420 563 C 2399 548 2376 542 2355 542 C 2311 542 2287 565 2287 595 C 2287 625 2328 632 2360 641 C 2398 650 2429 661 2429 689 C 2429 719 2398 729 2359 729 C 2328 729 2301 720 2280 704"
      />
    </g>
    <circle cx="1361" cy="459" r="34" fill="currentColor" />
    <path
      fill="currentColor"
      fill-rule="evenodd"
      transform="translate(1111 0)"
      d="M 724 534 C 704 519 678 510 649 510 C 577 510 520 566 520 635 C 520 705 576 760 646 760 C 674 760 699 749 719 729 C 725 749 741 760 760 760 C 784 760 803 744 803 726 C 803 715 798 707 789 697 C 781 687 778 676 778 661 L 778 554 C 778 536 765 522 747 522 C 738 522 730 527 724 534 Z M 649 574 C 615 574 588 601 588 635 C 588 668 615 694 649 694 C 682 694 709 668 709 635 C 709 601 682 574 649 574 Z"
    />
  </g>
</svg>

<style>
  .art-wordmark {
    display: block;
    width: auto;
    flex-shrink: 0;
  }

  .wordmark-text {
    color: var(--text);
  }
</style>
