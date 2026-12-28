import {
  VehicleRecord,
  VehicleStatus,
  PurchaseVoucher,
  StockMovement,
  InventorySummary,
  TransferRecord,
  StockImportSession,
  VehicleModel,
} from "@/types/inventory";
import {
  DEFAULT_BRANCHES,
  DEFAULT_LOCATIONS,
  DEFAULT_STORAGE_BINS,
  DEFAULT_SUB_DEALERS,
  DEFAULT_VEHICLE_MODELS,
} from "./modelCatalog.service";
import { YbcLedgerService } from "./ybcLedger.service";
import { db, FIREBASE_DATABASE_ID } from "@/lib/firebase/config";
import { doc, setDoc, writeBatch, collection, getDocs } from "firebase/firestore";

const STORAGE_KEYS = {
  VEHICLES: "mmc_inventory_vehicles_v1",
  PURCHASES: "mmc_inventory_purchases_v1",
  TRANSFERS: "mmc_inventory_transfers_v1",
  MOVEMENTS: "mmc_inventory_movements_v1",
  MODELS: "mmc_inventory_models_v1",
  DB_ID: "mmc_inventory_db_id_v1",
};

export class InventoryService {
  /**
   * Clears cached localStorage collections whenever the active Firestore database changes
   * (e.g. switching from `tests` to `(default)`) so stale records never leak across databases.
   */
  private static ensureCacheMatchesActiveDb(): void {
    if (typeof window === "undefined") return;
    try {
      const cachedDb = localStorage.getItem(STORAGE_KEYS.DB_ID);
      if (cachedDb !== FIREBASE_DATABASE_ID) {
        localStorage.removeItem(STORAGE_KEYS.VEHICLES);
        localStorage.removeItem(STORAGE_KEYS.PURCHASES);
        localStorage.removeItem(STORAGE_KEYS.TRANSFERS);
        localStorage.removeItem(STORAGE_KEYS.MOVEMENTS);
        localStorage.removeItem(STORAGE_KEYS.MODELS);
        localStorage.setItem(STORAGE_KEYS.DB_ID, FIREBASE_DATABASE_ID);
      }
    } catch (_) {}
  }

  /**
   * Helper to safely load data from browser localStorage
   */
  private static load<T>(key: string, defaultFactory: () => T): T {
    if (typeof window === "undefined") {
      return defaultFactory();
    }
    this.ensureCacheMatchesActiveDb();
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (_) {}
    const initial = defaultFactory();
    this.save(key, initial);
    return initial;
  }

  private static save<T>(key: string, data: T): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (_) {}
  }

  // ==================== PUBLIC API ====================

  public static getVehicles(branchId?: string): VehicleRecord[] {
    const vehicles = this.load<VehicleRecord[]>(STORAGE_KEYS.VEHICLES, () => []);
    if (branchId && branchId !== "ALL") {
      return vehicles.filter((v) => v.branchId === branchId);
    }
    return vehicles;
  }

  public static getVehicleById(vehicleId: string): VehicleRecord | undefined {
    const vehicles = this.getVehicles();
    return vehicles.find((v) => v.vehicleId === vehicleId);
  }

  public static getExistingChassisSet(): Set<string> {
    const vehicles = this.getVehicles();
    const set = new Set<string>();
    vehicles.forEach((v) => {
      if (v.chassisNumber) {
        set.add(v.chassisNumber.toUpperCase().trim());
      }
    });
    return set;
  }

  public static getInventorySummary(branchId?: string): InventorySummary[] {
    const vehicles = this.getVehicles(branchId);
    const summaryMap = new Map<string, InventorySummary>();

    vehicles.forEach((v) => {
      const key = `${v.branchId}_${v.modelId}_${v.colorId}`;
      let item = summaryMap.get(key);
      if (!item) {
        item = {
          summaryId: key,
          branchId: v.branchId,
          branchName: v.branchName,
          modelId: v.modelId,
          modelName: v.modelName,
          colorId: v.colorId,
          colorName: v.colorName,
          colorCode: v.colorCode,
          availableQuantity: 0,
          reservedQuantity: 0,
          inTransitQuantity: 0,
          soldQuantity: 0,
          damagedQuantity: 0,
          updatedAt: new Date().toISOString(),
        };
        summaryMap.set(key, item);
      }

      if (v.status === "AVAILABLE") item.availableQuantity++;
      else if (v.status === "RESERVED") item.reservedQuantity++;
      else if (v.status === "IN_TRANSIT" || v.status === "TRANSFER_PENDING") item.inTransitQuantity++;
      else if (v.status === "SOLD" || v.status === "DELIVERED") item.soldQuantity++;
      else if (v.status === "DAMAGED") item.damagedQuantity = (item.damagedQuantity || 0) + 1;
    });

    return Array.from(summaryMap.values());
  }

  public static getMovements(vehicleId?: string): StockMovement[] {
    const movements = this.load<StockMovement[]>(STORAGE_KEYS.MOVEMENTS, () => []);
    if (vehicleId) {
      return movements.filter((m) => m.vehicleId === vehicleId);
    }
    return movements.sort((a, b) => new Date(b.movementDate).getTime() - new Date(a.movementDate).getTime());
  }

  public static getTransfers(branchId?: string): TransferRecord[] {
    const transfers = this.load<TransferRecord[]>(STORAGE_KEYS.TRANSFERS, () => []);
    if (branchId && branchId !== "ALL") {
      return transfers.filter((t) => t.fromBranchId === branchId || t.toBranchId === branchId);
    }
    return transfers.sort((a, b) => new Date(b.initiatedAt).getTime() - new Date(a.initiatedAt).getTime());
  }

  public static getModels(): VehicleModel[] {
    return this.load(STORAGE_KEYS.MODELS, () => DEFAULT_VEHICLE_MODELS);
  }

  public static getPurchaseVouchers(branchId?: string): PurchaseVoucher[] {
    const vouchers = this.load<PurchaseVoucher[]>(STORAGE_KEYS.PURCHASES, () => []);
    if (branchId && branchId !== "ALL") {
      return vouchers.filter((v) => v.branchId === branchId);
    }
    return vouchers.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static async syncToFirestore(): Promise<{ success: boolean; count: number; error?: string }> {
    try {
      const vehicles = this.getVehicles();
      const movements = this.getMovements();
      const batch = writeBatch(db);

      vehicles.forEach((v) => {
        const ref = doc(db, "vehicles", v.vehicleId);
        batch.set(ref, v, { merge: true });

        const idRef = doc(db, "vehicleIdentifiers", v.chassisNumber.toUpperCase().trim());
        batch.set(idRef, {
          normalizedIdentifier: v.chassisNumber.toUpperCase().trim(),
          identifierType: "CHASSIS",
          vehicleId: v.vehicleId,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      });

      movements.slice(0, 25).forEach((m) => {
        const ref = doc(db, "stockMovements", m.movementId);
        batch.set(ref, m, { merge: true });
      });

      await batch.commit();
      return { success: true, count: vehicles.length };
    } catch (err: any) {
      console.error("Firestore sync error:", err);
      return { success: false, count: 0, error: err.message };
    }
  }

  /**
   * Mirrors active Firestore collections into localStorage for legacy helpers.
   * Replaces stale cache entries cleanly even when the active DB is empty.
   */
  public static async syncFromFirestore(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    this.ensureCacheMatchesActiveDb();
    let changed = false;

    try {
      const [vehSnap, movSnap, modelSnap] = await Promise.all([
        getDocs(collection(db, "vehicles")),
        getDocs(collection(db, "stockMovements")),
        getDocs(collection(db, "pricingModels")),
      ]);

      const remoteVehicles: VehicleRecord[] = [];
      vehSnap.docs.forEach((d) => {
        const remote = d.data() as VehicleRecord & { isActive?: boolean };
        if (!remote.vehicleId || remote.isActive === false) return;
        remoteVehicles.push(remote);
      });
      const prevVehiclesLen = this.getVehicles().length;
      if (prevVehiclesLen !== remoteVehicles.length || remoteVehicles.length > 0) {
        this.save(STORAGE_KEYS.VEHICLES, remoteVehicles);
        if (prevVehiclesLen !== remoteVehicles.length) changed = true;
      }

      const remoteMovements: StockMovement[] = [];
      movSnap.docs.forEach((d) => {
        const remote = d.data() as StockMovement & { isActive?: boolean };
        if (!remote.movementId || remote.isActive === false) return;
        remoteMovements.push(remote);
      });
      const prevMovementsLen = this.getMovements().length;
      if (prevMovementsLen !== remoteMovements.length || remoteMovements.length > 0) {
        this.save(STORAGE_KEYS.MOVEMENTS, remoteMovements);
        if (prevMovementsLen !== remoteMovements.length) changed = true;
      }

      if (!modelSnap.empty) {
        const localModels = this.getModels();
        const modelMap = new Map<string, VehicleModel>();
        const keyFor = (m: VehicleModel) => (m.modelName || m.modelId).trim().toLowerCase();
        localModels.forEach((m) => modelMap.set(keyFor(m), m));
        let modelChanged = false;

        modelSnap.docs.forEach((d) => {
          const remote = d.data() as VehicleModel & { isActive?: boolean };
          if (!remote.modelName || !remote.modelId || remote.isActive === false) return;
          const k = keyFor(remote);
          if (!modelMap.has(k)) {
            modelMap.set(k, remote);
            modelChanged = true;
          }
        });

        if (modelChanged) {
          this.setModels(Array.from(modelMap.values()), true);
          changed = true;
        }
      }
    } catch (err) {
      console.error(`[Firestore syncFromFirestore] Failed to load from ${FIREBASE_DATABASE_ID}:`, err);
    }

    return changed;
  }

    public static updateVehicleStatus(
    vehicleId: string,
    newStatus: VehicleStatus,
    notes: string = "Status updated by Yard Manager"
  ): void {
    const vehicles = this.getVehicles();
    const movements = this.getMovements();
    const v = vehicles.find((u) => u.vehicleId === vehicleId);
    if (!v) throw new Error("Vehicle not found");

    const oldStatus = v.status;
    v.status = newStatus;
    v.updatedAt = new Date().toISOString();

    movements.unshift({
      movementId: `MOV-${Date.now()}`,
      vehicleId: v.vehicleId,
      chassisNumber: v.chassisNumber,
      movementType: "ADJUSTMENT",
      referenceType: "MANUAL",
      referenceId: `ADJ-${Date.now().toString().slice(-4)}`,
      fromBranchId: v.branchId,
      fromBranchName: v.branchName,
      quantity: 1,
      movementDate: new Date().toISOString(),
      createdBy: "Yard Supervisor",
      notes: `${notes} (${oldStatus} → ${newStatus})`,
      createdAt: new Date().toISOString(),
    });

    this.save(STORAGE_KEYS.VEHICLES, vehicles);
    this.save(STORAGE_KEYS.MOVEMENTS, movements);
  }

  public static setModels(models: VehicleModel[], notify: boolean = false): void {
    this.save(STORAGE_KEYS.MODELS, models);
    if (notify && typeof window !== "undefined") {
      window.dispatchEvent(new Event("mmc-models-updated"));
    }
  }

  public static addVehicleModel(model: VehicleModel): void {
    const models = this.getModels();
    const existsIdx = models.findIndex(
      (m) =>
        m.modelId === model.modelId ||
        m.modelName.trim().toLowerCase() === model.modelName.trim().toLowerCase()
    );
    if (existsIdx >= 0) {
      models[existsIdx] = model;
    } else {
      models.push(model);
    }
    this.setModels(models, true);
  }

  /**
   * Commit a Bulk Import Session (Phase 1 & 3: Yamaha Inward Delivery)
   */
  public static commitBulkImport(
    session: StockImportSession,
    locationId: string,
    binId: string,
    branchId: string
  ): { addedCount: number; deductedCount: number; voucher: PurchaseVoucher } {
    const branch = DEFAULT_BRANCHES.find((b) => b.branchId === branchId) || DEFAULT_BRANCHES[0];
    const location = DEFAULT_LOCATIONS.find((l) => l.locationId === locationId) || DEFAULT_LOCATIONS[1];
    const bin = DEFAULT_STORAGE_BINS.find((b) => b.binId === binId) || DEFAULT_STORAGE_BINS[0];

    const currentVehicles = this.getVehicles();
    const currentMovements = this.getMovements();
    const existingChassis = this.getExistingChassisSet();

    const isOfficialDemo = session.supplierInvoiceNo === "E126008210";
    let baseVehicles = currentVehicles;
    if (isOfficialDemo) {
      baseVehicles = currentVehicles.filter((v) => v.supplierInvoiceNo !== "E126008210");
      existingChassis.clear();
      baseVehicles.forEach((v) => {
        if (v.chassisNumber) existingChassis.add(v.chassisNumber.toUpperCase().trim());
      });
    }

    const newVehicles: VehicleRecord[] = [];
    const newMovements: StockMovement[] = [];
    const now = new Date().toISOString();

    const voucherId = isOfficialDemo ? "PV-E126008210" : `PV-${Date.now().toString().slice(-6)}`;
    let addedCount = 0;
    let deductedCount = 0;

    session.rows.forEach((row) => {
      const chassisNorm = row.chassisNumber.toUpperCase().trim();
      if (!row.isValid || row.isDuplicate || existingChassis.has(chassisNorm)) {
        deductedCount++;
        return;
      }

      existingChassis.add(chassisNorm);
      addedCount++;

      const matchedModel = DEFAULT_VEHICLE_MODELS.find(
        (m) => m.modelName.toLowerCase() === row.modelName.toLowerCase()
      ) || DEFAULT_VEHICLE_MODELS[0];

      const matchedColor = matchedModel.colors.find(
        (c) =>
          c.colorName.toLowerCase() === row.color.toLowerCase() ||
          row.color.toLowerCase().includes(c.colorName.toLowerCase()) ||
          c.colorName.toLowerCase().includes(row.color.toLowerCase())
      ) || matchedModel.colors[0];

      const vehicleId = `VEH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const newUnit: VehicleRecord = {
        vehicleId,
        chassisNumber: chassisNorm,
        engineNumber: row.engineNumber || `ENG-${chassisNorm.slice(-6)}`,
        modelId: matchedModel.modelId,
        modelName: matchedModel.modelName,
        modelCode: matchedModel.modelCode,
        colorId: matchedColor.colorId,
        colorName: matchedColor.colorName,
        colorCode: matchedColor.colorCode,
        purchaseId: voucherId,
        supplierInvoiceNo: session.supplierInvoiceNo,
        supplierId: "SUP001",
        purchaseRate: row.purchaseRate || matchedModel.purchaseRate,
        branchId: branch.branchId,
        branchName: branch.branchName,
        locationId: location.locationId,
        locationName: location.locationName,
        storageBinId: bin.binId,
        binCode: bin.binCode,
        keyNumber: row.keyNumber,
        batteryNumber: row.batteryNumber,
        batteryMake: "Exide",
        manufacturingDate: row.manufacturingDate || now.split("T")[0],
        wheelType: "ALLOY",
        disk: true,
        autoStart: true,
        status: "AVAILABLE",
        createdAt: now,
        updatedAt: now,
      };

      newVehicles.push(newUnit);

      newMovements.push({
        movementId: `MOV-${Date.now()}-${addedCount}`,
        vehicleId,
        chassisNumber: chassisNorm,
        movementType: "PURCHASE",
        referenceType: "PURCHASE_VOUCHER",
        referenceId: voucherId,
        toBranchId: branch.branchId,
        toBranchName: branch.branchName,
        toLocationId: location.locationId,
        quantity: 1,
        movementDate: now,
        createdBy: "Inventory Head",
        notes: `Bulk Yamaha Import Invoice: ${session.supplierInvoiceNo}`,
        createdAt: now,
      });
    });

    const updatedVehicles = [...newVehicles, ...baseVehicles];
    const updatedMovements = [...newMovements, ...currentMovements];

    this.save(STORAGE_KEYS.VEHICLES, updatedVehicles);
    this.save(STORAGE_KEYS.MOVEMENTS, updatedMovements);

    // Group imported vehicles into structured voucher line items
    const itemsMap = new Map<string, {
      itemId: string;
      modelId: string;
      modelName: string;
      modelCode: string;
      colorId: string;
      colorName: string;
      quantity: number;
      purchaseRate: number;
      grossAmount: number;
      chassisList: any[];
    }>();

    newVehicles.forEach((v) => {
      const key = `${v.modelId}_${v.colorId}`;
      if (!itemsMap.has(key)) {
        itemsMap.set(key, {
          itemId: `ITEM-${key}`,
          modelId: v.modelId,
          modelName: v.modelName,
          modelCode: v.modelCode,
          colorId: v.colorId,
          colorName: v.colorName,
          quantity: 0,
          purchaseRate: v.purchaseRate,
          grossAmount: 0,
          chassisList: [],
        });
      }
      const it = itemsMap.get(key)!;
      it.quantity += 1;
      it.grossAmount += v.purchaseRate;
      it.chassisList.push({
        chassisNumber: v.chassisNumber,
        engineNumber: v.engineNumber,
        keyNumber: v.keyNumber,
        batteryNumber: v.batteryNumber,
        manufacturingDate: v.manufacturingDate,
        storageBinId: v.storageBinId,
        binCode: v.binCode,
      });
    });

    const items = Array.from(itemsMap.values());
    const subtotal = items.reduce((sum, it) => sum + it.grossAmount, 0);
    const taxAmount = Math.round(subtotal * 0.18);
    const grandTotal = subtotal + taxAmount;

    const newVoucher: PurchaseVoucher = {
      purchaseId: voucherId,
      voucherNumber: voucherId,
      supplierId: "SUP001",
      supplierName: "India Yamaha Motor Pvt. Ltd.",
      supplierInvoiceNo: session.supplierInvoiceNo || `YMH-INV-${Date.now().toString().slice(-4)}`,
      purchaseDate: isOfficialDemo ? "2026-09-10" : now.split("T")[0],
      branchId: branch.branchId,
      branchName: branch.branchName,
      locationId: location.locationId,
      locationName: location.locationName,
      storageBinId: bin.binId,
      binCode: bin.binCode,
      taxClassId: "GST001",
      totalQuantity: newVehicles.length,
      subtotal,
      discountTotal: 0,
      taxAmount,
      grandTotal,
      status: "POSTED",
      createdBy: "Inventory Head",
      createdAt: now,
      postedAt: now,
      items,
    };

    const currentVouchers = this.getPurchaseVouchers().filter((v) => !isOfficialDemo || v.supplierInvoiceNo !== "E126008210");
    this.save(STORAGE_KEYS.PURCHASES, [newVoucher, ...currentVouchers]);

    return { addedCount, deductedCount, voucher: newVoucher };
  }

  /**
   * Mirrors committed vehicles, voucher, and movement entries from modular features/ repo into local cache.
   */
  public static appendInwardBundle(
    newVehicles: VehicleRecord[],
    newVoucher: PurchaseVoucher,
    newMovements: StockMovement[]
  ): void {
    const existingChassis = this.getExistingChassisSet();
    const safeNewVehicles = newVehicles.filter(
      (v) => v.chassisNumber && !existingChassis.has(v.chassisNumber.toUpperCase().trim())
    );
    const updatedVehicles = [...safeNewVehicles, ...this.getVehicles()];
    const updatedMovements = [...newMovements, ...this.getMovements()];
    const currentVouchers = this.getPurchaseVouchers().filter(
      (v) => v.purchaseId !== newVoucher.purchaseId
    );
    this.save(STORAGE_KEYS.VEHICLES, updatedVehicles);
    this.save(STORAGE_KEYS.MOVEMENTS, updatedMovements);
    this.save(STORAGE_KEYS.PURCHASES, [newVoucher, ...currentVouchers]);
  }

  /**
   * Initiate and Dispatch a Stock Transfer (Focus 5B)
   */
  public static createAndDispatchTransfer(transfer: TransferRecord): void {
    const vehicles = this.getVehicles();
    const movements = this.getMovements();
    const transfers = this.getTransfers();
    const now = new Date().toISOString();

    transfer.items.forEach((item) => {
      const v = vehicles.find((unit) => unit.vehicleId === item.vehicleId);
      if (v) {
        v.status = "IN_TRANSIT";
        v.transferId = transfer.transferId;
        v.updatedAt = now;

        movements.unshift({
          movementId: `MOV-${Date.now()}-${item.vehicleId}`,
          vehicleId: v.vehicleId,
          chassisNumber: v.chassisNumber,
          movementType: "TRANSFER_OUT",
          referenceType: "TRANSFER",
          referenceId: transfer.transferId,
          fromBranchId: transfer.fromBranchId,
          fromBranchName: transfer.fromBranchName,
          toBranchId: transfer.toBranchId || null,
          toBranchName: transfer.toBranchName || transfer.subDealerName,
          quantity: 1,
          movementDate: now,
          createdBy: transfer.initiatedBy,
          notes: `Transfer dispatched: ${transfer.transferNumber}`,
          createdAt: now,
        });
      }
    });

    transfers.unshift(transfer);
    this.save(STORAGE_KEYS.VEHICLES, vehicles);
    this.save(STORAGE_KEYS.MOVEMENTS, movements);
    this.save(STORAGE_KEYS.TRANSFERS, transfers);

    // Auto-record debit/credit entry in Sub-Dealer ledger if dispatched to a sub-dealer
    if (transfer.destinationType === "SUB_DEALER" && transfer.subDealerId) {
      YbcLedgerService.recordTransferToLedger(transfer);
    }
  }

  /**
   * Confirm Receipt of Transfer at Destination Branch
   */
  public static receiveTransfer(
    transferId: string,
    receivedLocationId: string,
    receivedBinId: string
  ): void {
    const transfers = this.getTransfers();
    const vehicles = this.getVehicles();
    const movements = this.getMovements();
    const now = new Date().toISOString();

    const transfer = transfers.find((t) => t.transferId === transferId);
    if (!transfer) throw new Error("Transfer not found");

    transfer.status = "COMPLETED";
    transfer.receivedAt = now;
    transfer.receivedBy = "Receiving Branch Supervisor";

    const targetBranchId = transfer.toBranchId || transfer.fromBranchId;
    const targetBranch = DEFAULT_BRANCHES.find((b) => b.branchId === targetBranchId);
    const targetLocation = DEFAULT_LOCATIONS.find((l) => l.locationId === receivedLocationId);
    const targetBin = DEFAULT_STORAGE_BINS.find((b) => b.binId === receivedBinId);

    transfer.items.forEach((item) => {
      item.itemStatus = "RECEIVED";
      const v = vehicles.find((unit) => unit.vehicleId === item.vehicleId);
      if (v) {
        v.status = "AVAILABLE";
        v.branchId = targetBranchId;
        v.branchName = targetBranch?.branchName || v.branchName;
        v.locationId = targetLocation?.locationId || v.locationId;
        v.locationName = targetLocation?.locationName || v.locationName;
        v.storageBinId = targetBin?.binId || v.storageBinId;
        v.binCode = targetBin?.binCode || v.binCode;
        v.transferId = undefined;
        v.updatedAt = now;

        movements.unshift({
          movementId: `MOV-${Date.now()}-${item.vehicleId}`,
          vehicleId: v.vehicleId,
          chassisNumber: v.chassisNumber,
          movementType: "TRANSFER_IN",
          referenceType: "TRANSFER",
          referenceId: transfer.transferId,
          toBranchId: targetBranchId,
          toBranchName: targetBranch?.branchName,
          quantity: 1,
          movementDate: now,
          createdBy: "Receiving Branch Supervisor",
          notes: `Transfer completed: received in ${targetBin?.binCode || "Yard"}`,
          createdAt: now,
        });
      }
    });

    this.save(STORAGE_KEYS.TRANSFERS, transfers);
    this.save(STORAGE_KEYS.VEHICLES, vehicles);
    this.save(STORAGE_KEYS.MOVEMENTS, movements);
  }

  /**
   * Reset demonstration data back to pristine state
   */
  public static resetDemoData(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(STORAGE_KEYS.VEHICLES);
    localStorage.removeItem(STORAGE_KEYS.PURCHASES);
    localStorage.removeItem(STORAGE_KEYS.MOVEMENTS);
    localStorage.removeItem(STORAGE_KEYS.TRANSFERS);
    localStorage.removeItem(STORAGE_KEYS.MODELS);
    localStorage.removeItem(STORAGE_KEYS.DB_ID);
    window.location.reload();
  }
}

