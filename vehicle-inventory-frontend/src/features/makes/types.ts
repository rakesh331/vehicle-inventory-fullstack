export type VehicleType = {
  typeId: string;
  typeName: string;
};

export type Make = {
  makeId: string;
  makeName: string;
  vehicleTypes: VehicleType[];
};
