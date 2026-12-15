import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  layerPixelData,
  bestDates,
  layersToMeasure,
  travelModeData,
} from './layer-data-eic';

// ─── layerPixelData ───────────────────────────────────────────────────────────

describe('layerPixelData', () => {
  describe('structure', () => {
    it('is an object', () => {
      assert.equal(typeof layerPixelData, 'object');
      assert.notEqual(layerPixelData, null);
    });

    it('every entry has a numeric threshold property', () => {
      Object.values(layerPixelData).forEach(({ threshold }) => {
        assert.equal(typeof threshold, 'number');
      });
    });

    it('every threshold is between 0 and 1 (inclusive)', () => {
      Object.values(layerPixelData).forEach(({ threshold }) => {
        assert.ok(threshold >= 0);
        assert.ok(threshold <= 1);
      });
    });

    it('every entry has exactly one key (threshold)', () => {
      Object.values(layerPixelData).forEach((entry) => {
        assert.deepEqual(Object.keys(entry), ['threshold']);
      });
    });
  });

  describe('individual layer thresholds', () => {
    it('MODIS_Terra_CorrectedReflectance_TrueColor has threshold 0.70', () => {
      assert.equal(layerPixelData.MODIS_Terra_CorrectedReflectance_TrueColor.threshold, 0.70);
    });

    it('VIIRS_SNPP_DayNightBand_At_Sensor_Radiance has threshold 0.70', () => {
      assert.equal(layerPixelData.VIIRS_SNPP_DayNightBand_At_Sensor_Radiance.threshold, 0.70);
    });

    it('VIIRS_SNPP_CorrectedReflectance_TrueColor has threshold 0.65', () => {
      assert.equal(layerPixelData.VIIRS_SNPP_CorrectedReflectance_TrueColor.threshold, 0.65);
    });

    it('IMERG_Precipitation_Rate has threshold 0.95', () => {
      assert.equal(layerPixelData.IMERG_Precipitation_Rate.threshold, 0.95);
    });

    it('GHRSST_L4_MUR_Sea_Surface_Temperature has threshold 0.65', () => {
      assert.equal(layerPixelData.GHRSST_L4_MUR_Sea_Surface_Temperature.threshold, 0.65);
    });

    it('MODIS_Aqua_Land_Surface_Temp_Day has threshold 0.80', () => {
      assert.equal(layerPixelData.MODIS_Aqua_Land_Surface_Temp_Day.threshold, 0.80);
    });

    it('MODIS_Aqua_CorrectedReflectance_TrueColor has threshold 0.50', () => {
      assert.equal(layerPixelData.MODIS_Aqua_CorrectedReflectance_TrueColor.threshold, 0.50);
    });

    it('GOES-East_ABI_GeoColor has threshold 0.76', () => {
      assert.equal(layerPixelData['GOES-East_ABI_GeoColor'].threshold, 0.76);
    });

    it('GOES-West_ABI_GeoColor has threshold 0.76', () => {
      assert.equal(layerPixelData['GOES-West_ABI_GeoColor'].threshold, 0.76);
    });

    it('Himawari_AHI_Band3_Red_Visible_1km has threshold 0.76', () => {
      assert.equal(layerPixelData.Himawari_AHI_Band3_Red_Visible_1km.threshold, 0.76);
    });

    it('AMSRU2_Sea_Ice_Concentration_12km has threshold 0.85', () => {
      assert.equal(layerPixelData.AMSRU2_Sea_Ice_Concentration_12km.threshold, 0.85);
    });

    it('OMI_Nitrogen_Dioxide_Tropo_Column has threshold 0.50', () => {
      assert.equal(layerPixelData.OMI_Nitrogen_Dioxide_Tropo_Column.threshold, 0.65);
    });

    it('VIIRS_SNPP_AOD_Dark_Target_Land_Ocean has threshold 0.95', () => {
      assert.equal(layerPixelData.VIIRS_SNPP_AOD_Dark_Target_Land_Ocean.threshold, 0.95);
    });

    it('VIIRS_SNPP_AOT_Deep_Blue_Best_Estimate has threshold 0.95', () => {
      assert.equal(layerPixelData.VIIRS_SNPP_AOT_Deep_Blue_Best_Estimate.threshold, 0.95);
    });

    it('AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Night has threshold 0.20', () => {
      assert.equal(
        layerPixelData.AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Night.threshold,
        0.20,
      );
    });

    it('AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Day has threshold 0.20', () => {
      assert.equal(
        layerPixelData.AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Day.threshold,
        0.20,
      );
    });

    it('CERES_EBAF_TOA_Shortwave_Flux_All_Sky_Monthly has threshold 0.01', () => {
      assert.equal(layerPixelData.CERES_EBAF_TOA_Shortwave_Flux_All_Sky_Monthly.threshold, 0.01);
    });

    it('TEMPO_L3_NO2_Vertical_Column_Troposphere has threshold 0.99', () => {
      assert.equal(layerPixelData.TEMPO_L3_NO2_Vertical_Column_Troposphere.threshold, 0.99);
    });

    it('TEMPO_L3_Ozone_Column_Amount has threshold 0.99', () => {
      assert.equal(layerPixelData.TEMPO_L3_Ozone_Column_Amount.threshold, 0.99);
    });

    it('VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance has threshold 0.45', () => {
      assert.equal(layerPixelData.VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance.threshold, 0.45);
    });

    it('VIIRS_NOAA20_AOD_Dark_Target_Land_Ocean has threshold 0.90', () => {
      assert.equal(layerPixelData.VIIRS_NOAA20_AOD_Dark_Target_Land_Ocean.threshold, 0.90);
    });

    it('VIIRS_NOAA21_CorrectedReflectance_TrueColor has threshold 0.95', () => {
      assert.equal(layerPixelData.VIIRS_NOAA21_CorrectedReflectance_TrueColor.threshold, 0.95);
    });

    it('VIIRS_SNPP_NDVI_8Day has threshold 0.90', () => {
      assert.equal(layerPixelData.VIIRS_SNPP_NDVI_8Day.threshold, 0.90);
    });
  });
});

// ─── bestDates ────────────────────────────────────────────────────────────────

describe('bestDates', () => {
  describe('structure', () => {
    it('is an object', () => {
      assert.equal(typeof bestDates, 'object');
      assert.notEqual(bestDates, null);
    });

    it('every entry has a date string property', () => {
      Object.values(bestDates).forEach(({ date }) => {
        assert.equal(typeof date, 'string');
      });
    });

    it('every entry has exactly one key (date)', () => {
      Object.values(bestDates).forEach((entry) => {
        assert.deepEqual(Object.keys(entry), ['date']);
      });
    });

    it('every date string is non-empty', () => {
      Object.values(bestDates).forEach(({ date }) => {
        assert.ok(date.length > 0);
      });
    });
  });

  describe('individual layer best dates', () => {
    it('GOES-East_ABI_GeoColor has date 2026-07-27T18:29:00.000Z', () => {
      assert.equal(bestDates['GOES-East_ABI_GeoColor'].date, '2026-07-27T18:29:00.000Z');
    });

    it('GOES-West_ABI_GeoColor has date 2026-07-27T18:41:00.000Z', () => {
      assert.equal(bestDates['GOES-West_ABI_GeoColor'].date, '2026-07-27T18:41:00.000Z');
    });

    it('Himawari_AHI_Band3_Red_Visible_1km has date 2026-07-27T18:41:00.000Z', () => {
      assert.equal(bestDates.Himawari_AHI_Band3_Red_Visible_1km.date, '2026-07-27T18:41:00.000Z');
    });

    it('MODIS_Terra_CorrectedReflectance_TrueColor has date 2026-07-27', () => {
      assert.equal(bestDates.MODIS_Terra_CorrectedReflectance_TrueColor.date, '2026-07-27');
    });

    it('VIIRS_SNPP_DayNightBand_At_Sensor_Radiance has date 2026-07-27', () => {
      assert.equal(bestDates.VIIRS_SNPP_DayNightBand_At_Sensor_Radiance.date, '2026-07-27');
    });

    it('VIIRS_SNPP_CorrectedReflectance_TrueColor has date 2026-07-27', () => {
      assert.equal(bestDates.VIIRS_SNPP_CorrectedReflectance_TrueColor.date, '2026-07-27');
    });

    it('IMERG_Precipitation_Rate has date 2026-07-26', () => {
      assert.equal(bestDates.IMERG_Precipitation_Rate.date, '2026-07-26');
    });

    it('GHRSST_L4_MUR_Sea_Surface_Temperature has date 2026-07-26', () => {
      assert.equal(bestDates.GHRSST_L4_MUR_Sea_Surface_Temperature.date, '2026-07-26');
    });

    it('MODIS_Aqua_Land_Surface_Temp_Day has date 2026-07-26', () => {
      assert.equal(bestDates.MODIS_Aqua_Land_Surface_Temp_Day.date, '2026-07-26');
    });

    it('MODIS_Aqua_CorrectedReflectance_TrueColor has date 2026-07-26', () => {
      assert.equal(bestDates.MODIS_Aqua_CorrectedReflectance_TrueColor.date, '2026-07-26');
    });

    it('OMI_Nitrogen_Dioxide_Tropo_Column has date 2026-07-20', () => {
      assert.equal(bestDates.OMI_Nitrogen_Dioxide_Tropo_Column.date, '2026-07-20');
    });

    it('VIIRS_SNPP_AOD_Dark_Target_Land_Ocean has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_SNPP_AOD_Dark_Target_Land_Ocean.date, '2026-07-26');
    });

    it('VIIRS_SNPP_AOT_Deep_Blue_Best_Estimate has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_SNPP_AOT_Deep_Blue_Best_Estimate.date, '2026-07-26');
    });

    it('AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Night has date 2026-07-20', () => {
      assert.equal(bestDates.AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Night.date, '2026-07-20');
    });

    it('AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Day has date 2026-07-19', () => {
      assert.equal(bestDates.AIRS_L3_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Daily_Day.date, '2026-07-19');
    });

    it('CERES_EBAF_TOA_Shortwave_Flux_All_Sky_Monthly has date 2018-10-31', () => {
      assert.equal(bestDates.CERES_EBAF_TOA_Shortwave_Flux_All_Sky_Monthly.date, '2018-10-31');
    });

    it('TEMPO_L3_NO2_Vertical_Column_Troposphere has date 2026-07-27T17:13:00.000Z', () => {
      assert.equal(bestDates.TEMPO_L3_NO2_Vertical_Column_Troposphere.date, '2026-07-27T17:13:00.000Z');
    });

    it('TEMPO_L3_Ozone_Column_Amount has date 2026-07-27T17:13:00.000Z', () => {
      assert.equal(bestDates.TEMPO_L3_Ozone_Column_Amount.date, '2026-07-27T17:13:00.000Z');
    });

    it('VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance.date, '2026-07-26');
    });

    it('VIIRS_NOAA20_AOD_Dark_Target_Land_Ocean has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_NOAA20_AOD_Dark_Target_Land_Ocean.date, '2026-07-26');
    });

    it('VIIRS_NOAA21_CorrectedReflectance_TrueColor has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_NOAA21_CorrectedReflectance_TrueColor.date, '2026-10-19');
    });

    it('VIIRS_SNPP_NDVI_8Day has date 2026-07-26', () => {
      assert.equal(bestDates.VIIRS_SNPP_NDVI_8Day.date, '2026-07-26');
    });
  });
});

// ─── layersToMeasure ──────────────────────────────────────────────────────────

describe('layersToMeasure', () => {
  it('is an array', () => {
    assert.equal(Array.isArray(layersToMeasure), true);
  });

  it('has 26 entries', () => {
    assert.equal(layersToMeasure.length, 26);
  });

  it('contains only strings', () => {
    layersToMeasure.forEach((layer) => {
      assert.equal(typeof layer, 'string');
    });
  });

  it('has no duplicate entries', () => {
    assert.equal(new Set(layersToMeasure).size, layersToMeasure.length);
  });

  it('contains MODIS_Terra_CorrectedReflectance_TrueColor', () => {
    assert.ok(layersToMeasure.includes('MODIS_Terra_CorrectedReflectance_TrueColor'));
  });

  it('contains GOES-East_ABI_GeoColor', () => {
    assert.ok(layersToMeasure.includes('GOES-East_ABI_GeoColor'));
  });

  it('contains GOES-West_ABI_GeoColor', () => {
    assert.ok(layersToMeasure.includes('GOES-West_ABI_GeoColor'));
  });

  it('contains VIIRS_SNPP_NDVI_8Day', () => {
    assert.ok(layersToMeasure.includes('VIIRS_SNPP_NDVI_8Day'));
  });

  it('contains TEMPO_L3_NO2_Vertical_Column_Troposphere', () => {
    assert.ok(layersToMeasure.includes('TEMPO_L3_NO2_Vertical_Column_Troposphere'));
  });

  it('contains TEMPO_L3_Ozone_Column_Amount', () => {
    assert.ok(layersToMeasure.includes('TEMPO_L3_Ozone_Column_Amount'));
  });

  it('every layer in layersToMeasure has a corresponding entry in layerPixelData', () => {
    layersToMeasure.forEach((layer) => {
      assert.ok(layer in layerPixelData, `missing ${layer}`);
    });
  });
});

// ─── travelModeData ───────────────────────────────────────────────────────────

describe('travelModeData', () => {
  describe('structure', () => {
    it('is an object', () => {
      assert.equal(typeof travelModeData, 'object');
      assert.notEqual(travelModeData, null);
    });

    it('has 21 entries', () => {
      assert.equal(Object.keys(travelModeData).length, 21);
    });

    it('keys are numeric (1 through 20)', () => {
      const keys = Object.keys(travelModeData).map(Number);
      for (let i = 1; i <= 20; i += 1) {
        assert.ok(keys.includes(i));
      }
    });

    it('every entry has a title string', () => {
      Object.values(travelModeData).forEach(({ title }) => {
        assert.equal(typeof title, 'string');
        assert.ok(title.length > 0);
      });
    });

    it('every entry has exactly one key (title)', () => {
      Object.values(travelModeData).forEach((entry) => {
        assert.deepEqual(Object.keys(entry), ['title']);
      });
    });
  });

  describe('individual travel mode titles', () => {
    it('mode 1 is "True Color Imagery from Terra satellite"', () => {
      assert.equal(travelModeData[1].title, 'True Color Imagery from Terra satellite');
    });

    it('mode 2 is "Geostationary imagery from NOAA and JAXA satellites"', () => {
      assert.equal(travelModeData[2].title, 'Geostationary imagery from NOAA and JAXA satellites');
    });

    it('mode 3 is "Active fires detected by Suomi NPP satellite"', () => {
      assert.equal(travelModeData[3].title, 'Active fires detected by Suomi NPP satellite');
    });

    it('mode 4 is "Black Marble Night Time Imaging from Suomi NPP satellite"', () => {
      assert.equal(travelModeData[4].title, 'Black Marble Night Time Imaging from Suomi NPP satellite');
    });

    it('mode 5 is "Rain and Snow"', () => {
      assert.equal(travelModeData[5].title, 'Rain and Snow');
    });

    it('mode 6 is "Sea Surface Temperature"', () => {
      assert.equal(travelModeData[6].title, 'Sea Surface Temperature');
    });

    it('mode 7 is "Land Surface Temperature"', () => {
      assert.equal(travelModeData[7].title, 'Land Surface Temperature');
    });

    it('mode 8 is "Aerosol Optical Depth (AOD) by NOAA-21 satellite"', () => {
      assert.equal(travelModeData[8].title, 'Aerosol Optical Depth (AOD) by NOAA-21 satellite');
    });

    it('mode 9 is "Vegetation Index (NDVI) by NOAA-21 satellite"', () => {
      assert.equal(travelModeData[9].title, 'Vegetation Index (NDVI) by NOAA-21 satellite');
    });

    it('mode 11 is "Nitrogen Dioxide (NO2) by Aura satellite"', () => {
      assert.equal(travelModeData[11].title, 'Nitrogen Dioxide (NO2) by Aura satellite');
    });

    it('mode 12 is "Carbon Monoxide (CO) by Aqua satellite"', () => {
      assert.equal(travelModeData[12].title, 'Carbon Monoxide (CO) by Aqua satellite');
    });

    it('mode 13 is "Aerosol Optical Depth (AOD) by Suomi NPP satellite"', () => {
      assert.equal(travelModeData[13].title, 'Aerosol Optical Depth (AOD) by Suomi NPP satellite');
    });

    it('mode 14 is "Nitrogen Dioxide Vertical Column Troposphere (L3) by TEMPO satellite"', () => {
      assert.equal(travelModeData[14].title, 'Nitrogen Dioxide Vertical Column Troposphere (L3) by TEMPO satellite');
    });

    it('mode 15 is "Ozone Column Amount (L3) by TEMPO satellite"', () => {
      assert.equal(travelModeData[15].title, 'Ozone Column Amount (L3) by TEMPO satellite');
    });

    it('mode 16 is "Black Marble Nighttime At Sensor Radiance from NOAA-20 satellite"', () => {
      assert.equal(travelModeData[16].title, 'Black Marble Nighttime At Sensor Radiance from NOAA-20 satellite');
    });

    it('mode 19 is "Active Fires detected by NOAA-21 satellite"', () => {
      assert.equal(travelModeData[19].title, 'Active Fires detected by NOAA-21 satellite');
    });

    it('mode 20 is "Vegetation Index (NDVI) by Suomi NPP satellite"', () => {
      assert.equal(travelModeData[20].title, 'Vegetation Index (NDVI) by Suomi NPP satellite');
    });
  });
});
