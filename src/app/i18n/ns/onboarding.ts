import { ns } from "../types";

/*
 * Boot loading screen + the three first-run splash (onboarding) slides.
 * Category labels on slide 1 are reused from CATEGORIES (ServicePage), so they
 * are not duplicated here.
 */
export const onboarding = ns({
  en: {
    // ── Loading screen ──
    appName: "LAO CITIZEN CENTER",
    appSub: "ສູນພົນລະເມືອງລາວ",
    loading: "Loading…",
    issuedBy: "Ministry of Home Affairs · Ministry of Public Security",

    // ── Shared controls ──
    skip: "Skip",
    next: "Next",
    back: "Back",
    getStarted: "Get started",
    slideOf: "Slide {current} of {total}",

    // ── Slide 1 — services ──
    slide1Badge: "Welcome",
    slide1Title: "Every public service in one app",
    slide1Desc:
      "Residence certificates, birth and marriage registration, bills and taxes — reach dozens of government services without queuing at an office.",

    // ── Slide 2 — apply & track ──
    slide2Badge: "Apply & track",
    slide2Title: "Apply once, follow every step",
    slide2Desc:
      "Submit from your phone and watch your application move from submitted to approved — with a clear reason whenever something needs fixing.",
    trackDocTitle: "Residence Certificate",
    trackStepSubmitted: "Submitted",
    trackStepUnderReview: "Under review",
    trackStepApproved: "Approved",

    // ── Slide 3 — documents ──
    slide3Badge: "Secure",
    slide3Title: "Official documents, safely stored",
    slide3Desc:
      "Approved certificates stay in your account. View, download or let an officer scan the verification code — whenever you need them.",
    idCardBrand: "LaoID",
    idCardSub: "Digital Identity",
    idVerified: "Verified",
    idHolder: "Holder",
    idHolderValue: "Somchai Vongkhamphanh",
    idScan: "Scan to verify",
  },
  lo: {
    // ── Loading screen ──
    appName: "ສູນພົນລະເມືອງລາວ",
    appSub: "LAO CITIZEN CENTER",
    loading: "ກຳລັງໂຫຼດ…",
    issuedBy: "ກະຊວງພາຍໃນ · ກະຊວງປ້ອງກັນຄວາມສະຫງົບ",

    // ── Shared controls ──
    skip: "ຂ້າມ",
    next: "ຕໍ່ໄປ",
    back: "ກັບຄືນ",
    getStarted: "ເລີ່ມນຳໃຊ້",
    slideOf: "ໜ້າທີ {current} ຈາກ {total}",

    // ── Slide 1 — services ──
    slide1Badge: "ຍິນດີຕ້ອນຮັບ",
    slide1Title: "ທຸກບໍລິການລັດ ຢູ່ໃນແອັບດຽວ",
    slide1Desc:
      "ໃບຢັ້ງຢືນທີ່ຢູ່, ການແຈ້ງເກີດ ແລະ ການແຕ່ງດອງ, ໃບບິນ ແລະ ອາກອນ — ເຂົ້າເຖິງບໍລິການລັດຖະການຫຼາຍສິບລາຍການ ໂດຍບໍ່ຕ້ອງໄປຕໍ່ຄິວຢູ່ຫ້ອງການ.",

    // ── Slide 2 — apply & track ──
    slide2Badge: "ຍື່ນ ແລະ ຕິດຕາມ",
    slide2Title: "ຍື່ນຄັ້ງດຽວ ຕິດຕາມໄດ້ທຸກຂັ້ນຕອນ",
    slide2Desc:
      "ຍື່ນຄຳຮ້ອງຈາກມືຖືຂອງທ່ານ ແລະ ຕິດຕາມສະຖານະຈາກການຍື່ນຈົນຮອດການອະນຸມັດ — ພ້ອມເຫດຜົນທີ່ຊັດເຈນ ເມື່ອມີສິ່ງໃດຕ້ອງແກ້ໄຂ.",
    trackDocTitle: "ໃບຢັ້ງຢືນທີ່ຢູ່ອາໄສ",
    trackStepSubmitted: "ຍື່ນແລ້ວ",
    trackStepUnderReview: "ກຳລັງກວດສອບ",
    trackStepApproved: "ອະນຸມັດແລ້ວ",

    // ── Slide 3 — documents ──
    slide3Badge: "ປອດໄພ",
    slide3Title: "ເອກະສານທາງການ ເກັບຮັກສາຢ່າງປອດໄພ",
    slide3Desc:
      "ໃບຢັ້ງຢືນທີ່ອະນຸມັດແລ້ວຈະຢູ່ໃນບັນຊີຂອງທ່ານ. ເບິ່ງ, ດາວໂຫຼດ ຫຼື ໃຫ້ເຈົ້າໜ້າທີ່ສະແກນລະຫັດຢືນຢັນ — ໄດ້ທຸກເມື່ອທີ່ຕ້ອງການ.",
    idCardBrand: "LaoID",
    idCardSub: "ເອກະລັກດິຈິຕອນ",
    idVerified: "ຢືນຢັນແລ້ວ",
    idHolder: "ຜູ້ຖືບັດ",
    idHolderValue: "ສົມໄຊ ວົງຄຳພັນ",
    idScan: "ສະແກນເພື່ອຢືນຢັນ",
  },
});
