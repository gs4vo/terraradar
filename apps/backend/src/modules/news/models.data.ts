/** Modelos abertos da Mozilla (MPL 2.0): endereço e conferência de cada arquivo. */
export interface ModelFiles {
  model: readonly [location: string, sha256: string];
  lex: readonly [location: string, sha256: string];
  vocab: readonly [location: string, sha256: string];
}

/** De cada língua para o inglês; "en" é do inglês para o português. */
export const MODELS: Record<string, ModelFiles> = {
  en: {
    model: ["main-workspace/translations-models/357d1004-e004-4f93-bbb5-b6b90641e9b4.bin", "07892fd2544ee79dcb643615d8f2debb9793fae16842e87c328e27a3dd26a770"],
    lex: ["main-workspace/translations-models/c4192576-e76a-4edc-9346-1f90af10f6ae.bin", "ccb4c31c9e1899d77a200e71a86958e6ef6c8649627d0bbf3f873b57d9f236bd"],
    vocab: ["main-workspace/translations-models/e5688e52-a5c1-458b-9dbb-459fdcec0b7d.spm", "d9f46182823d5bbc84201252b2dfcac28f63e561f0ec827ed858f241864c9def"]
  },
  es: {
    model: ["main-workspace/translations-models/d7256ea9-7731-4f15-866c-62998eef93b9.bin", "4aed7734152ae0045d1a69ae49c86cfda18f53c61f90e95e1d1de1c7c7c3b033"],
    lex: ["main-workspace/translations-models/a55a9cf2-8a8c-4942-a528-91e93d081746.bin", "e2610211d3b9577d012638fe7e7e74ed7b4b708ce96b9e792e67c282a6492daa"],
    vocab: ["main-workspace/translations-models/8695cc3d-7897-4c29-808b-bc983a93d1cd.spm", "5ae254fa9b15aa182e70fd2a6186b1333c63a29a48043a9224c6aa4fcac058ad"]
  },
  fr: {
    model: ["main-workspace/translations-models/8ef78b1c-df6c-49fc-8cae-cf8c0c2a6630.bin", "15f997bc0d13808b0b0fbd0786e684a3c8a52adcd8071844b76123fdacbf2b90"],
    lex: ["main-workspace/translations-models/c4d99496-81bf-480f-b0bb-3aebacdcbe8e.bin", "87c6752ea908f5f0347c10ac0cf7d80d9c2f4f20c81c90168f3e8230b56d4440"],
    vocab: ["main-workspace/translations-models/11ecb9da-60dd-4b39-aa12-27883099294b.spm", "783abf3abe075afdf8d85d233994bef2c3a064e935ab1bed946820aff6ac002a"]
  },
  it: {
    model: ["main-workspace/translations-models/a6e3de84-6612-4546-a4ef-b658ee23ca08.bin", "21b70978ce2f3b4da7a06b5de86a09abe3acd30b9eee1b2ebb3582b9bad790bf"],
    lex: ["main-workspace/translations-models/122ac310-0f7b-40d5-b49d-bcee81077c85.bin", "0700d6d70b30490e68ff9deca0b45b80310745b491855bde3a13e1692d0cbce1"],
    vocab: ["main-workspace/translations-models/51b5a437-9daa-481e-a9bc-311f2b3f490c.spm", "3ef0211d4ae6db21440892f180f2019fe2bfc110a330ffa9d2eca9665e4f2bc5"]
  },
  de: {
    model: ["main-workspace/translations-models/f44b1b1b-9df6-4ece-971e-0e5ce96fae54.bin", "3e6f7c2c2425d10824797270b382bee718ff34af2cab9308841c82ca46dc6f20"],
    lex: ["main-workspace/translations-models/d0e4efcb-6145-43db-a69e-568904cc2925.bin", "113b98460468360cca68c042e1cddf49c4e1931cbb975ed04349c9a3bd607010"],
    vocab: ["main-workspace/translations-models/8ad4d93e-21e6-4862-81d5-c1c3a7d0767b.spm", "69f730becafa48e3bb2c244eab66456877c08959a02f2bd5519b5a3088b62f9c"]
  },
  nl: {
    model: ["main-workspace/translations-models/71841772-36c8-483a-a3a2-4564aa55aa7d.bin", "ff987741ff15a5d94fff16cbef28f2b0a85a6e9547d982fad60ac09d16d11270"],
    lex: ["main-workspace/translations-models/42bce52f-f0bf-4771-82d9-507af6aed9db.bin", "811ac8f9dcbd12706e2d73a7057a7bbe6b9f0607d15170ffe9439977e8229b41"],
    vocab: ["main-workspace/translations-models/fdbc9d1b-0246-4405-a57f-28fd41b734f7.spm", "c09588ca5662b230ed65bd39a07f58d9f7dd21c3a19e4aeb1bff39bf3b297c56"]
  },
  no: {
    model: ["main-workspace/translations-models/20260522193045--9feb1537-4a06-4fe2-b680-186a24793b29--0963f0ba-1574-4da9-aac8-ae8ae8a3ff3b.bin", "00ab7b969156f6c948be59dad4755e47a24eeb31aa39f02f1de7bce43081cc2a"],
    lex: ["main-workspace/translations-models/20260522193036--b74a4188-2902-4975-a9ca-1727443e2fc1--9fe22488-5d86-4cea-a14f-9d461a2b2ce7.bin", "cc07976874c905e859918be71d3fe993c9ec8696d986db2418bb1a16ff4ea500"],
    vocab: ["main-workspace/translations-models/20260522193032--70cbb53a-bdad-427b-835f-86aa7bae1ff9--783b30c6-7de5-4b7c-b434-896416277f4e.spm", "23eb1743070efac5a447f4f72aafda69b1985af272cece85a2f0bb08e6fcdeef"]
  },
  fi: {
    model: ["main-workspace/translations-models/53159619-d082-4a0a-95c3-48b5765bee9b.bin", "e3887341f18bcc7787d9b59eb1229b56eefce18d49b7ebf1e62c55d65a377321"],
    lex: ["main-workspace/translations-models/285fa313-3daa-4117-b6fe-4246295fddab.bin", "8bad431e07b062ba47f363b76e4656cc743fd608316d8a4830a4315e44ac9abb"],
    vocab: ["main-workspace/translations-models/473d4127-c4ad-4e55-8263-15be0bb60985.spm", "6a866911427f2916609ae89c7f2f04a78de3fdd8aa183039ecba986635d4f246"]
  },
  ro: {
    model: ["main-workspace/translations-models/5e717d94-7c4e-4fd6-af34-63e3c29682af.bin", "e7542557fc6dbafacddae7b48e67fcdb07bd67b3fb55a76139edf366eca5dbdb"],
    lex: ["main-workspace/translations-models/6661bfc3-fd0e-47ae-ab65-4c19adaa5ab0.bin", "d242745eadff6f345784fccf1d58046061501b28c8190ba5912a9da5f056cd2f"],
    vocab: ["main-workspace/translations-models/6cfea415-f0ff-47d7-ac93-5450bc92f0aa.spm", "2a690fbcd1b79bc9b99c43d582252720e0900245c82ecc813c8eb05cf063fd0c"]
  },
  ru: {
    model: ["main-workspace/translations-models/20260901210056--9781ee2a-d15e-4fe8-893d-687193373fff--37b65106-c6cd-4ed2-a28e-3acd72725429.bin", "aa0efa194b3dbd2da129ba0b8db8ef139126cb0914e57072f62061294746f1e2"],
    lex: ["main-workspace/translations-models/20260901210100--fd808a7b-0081-427d-83a5-7043bdd97a87--215ca362-0436-495d-b89d-542187b696cb.bin", "c944e753f298bbdf6506388de7257fb48cbd12c83e2807e2c284fc323771895b"],
    vocab: ["main-workspace/translations-models/20260901210058--222363ca-4a98-48a9-9162-65acdffc2572--ba370dc8-709d-42cd-b68c-83b912bd3e38.spm", "de8af5f87e231ee4016cec4bb482e6b584cb1ca34dcb624fc7b8398f25bb35df"]
  },
  ar: {
    model: ["main-workspace/translations-models/d66f948a-452f-45d4-adc1-e9cb9acb8766.bin", "7b7af0282dc5f4d8805b9a298c2fa828967e3f09ca10f1942ebeea0b2cfc12fa"],
    lex: ["main-workspace/translations-models/856e509e-56c6-4b05-ab20-acd66650eaf0.bin", "4b45f14dbea40d368093a13563fc1ca48457ee70c1291c82b206f3baff210081"],
    vocab: ["main-workspace/translations-models/2dc6ab68-1f3e-4149-9c7c-d3dc1e6f70c3.spm", "51b4ee3f828d10015464523d0b4f5a6c086b0b2a9bde716a581001cf6c260366"]
  },
  hi: {
    model: ["main-workspace/translations-models/fe8b6e35-403a-493d-996a-4842e86cf9b7.bin", "c82fd6ed3794b79fb9dde0718a22324502a408a9eca73497b5d0a4b8024ec6de"],
    lex: ["main-workspace/translations-models/d5c8cc93-ccd8-4fc5-9739-1085b6ab25cd.bin", "e789be33dfdb639e98f5cf9eb01aa945ec3c882f68f3c8860389cf846f0112d8"],
    vocab: ["main-workspace/translations-models/ab2371ea-810c-4dcb-bedf-35fb9e07696a.spm", "9cbc02094ac2ebd75211b3bb6789a9d6fa112ce3c08e897f1645f18b21fbab00"]
  },
  sv: {
    model: ["main-workspace/translations-models/c9320d7a-0b85-444f-8b8e-4b83ddf86cbb.bin", "92d79e2725718b84aed486473bdfcbe6bba3e7094922d4bead8a121cfa346372"],
    lex: ["main-workspace/translations-models/346b91bf-2540-43fa-a7d2-684e02f19252.bin", "1c4640765e806d905cdc4f51158f6f869c78709b9e8a43070877965fa13c160e"],
    vocab: ["main-workspace/translations-models/60d6442e-ef60-4074-b1b3-330b916d619b.spm", "93427195fac4125722ed778707478ef78cb77b3fdf1ed5b93bee9fd36e30a8ec"]
  }
};
