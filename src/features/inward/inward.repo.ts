import { PurchaseVouchersRepo } from "../purchase-vouchers/purchaseVouchers.repo";
import { CommittedInwardPayload } from "../purchase-vouchers/purchaseVouchers.schema";

export class InwardRepo {
  public static getExistingIdentifiers() {
    return PurchaseVouchersRepo.getExistingIdentifiers();
  }

  public static commitInwardBundle(payload: CommittedInwardPayload) {
    return PurchaseVouchersRepo.commitInwardBundle(payload);
  }
}

