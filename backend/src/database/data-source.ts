import "reflect-metadata";
import { config } from "dotenv";
import { DataSource } from "typeorm";
import { databaseOptions } from "./options";

config({ quiet: true });

export default new DataSource(databaseOptions(process.env));
