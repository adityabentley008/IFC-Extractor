"""-----------------------------------------------------------------------------------------+
|
| $Source: src/Helpers/Helpers_TowerDataGenerator/Service/DatabaseService.py $
|
| $Copyright: (c) 2023 Bentley Systems, Incorporated. All rights reserved. $
|
+-----------------------------------------------------------------------------------------"""

from Helpers.Common.constantMessages import *
from Helpers.Common.readAppSettings import *
import sqlite3
import logging
from .AntennaUsDbService import AntennaUsDbService
from .MiscellaneousDbService import MiscellaneousDbService
from .TowerMountsDbService import TowerMountsDbService
import Helpers.Helpers_TowerDataGenerator.utils as utils

logger = logging.getLogger(__name__)

class DatabaseService:
    def __init__(self) -> None:
        pass

    def getModelDetailsByModelName(self, modelName, paramType = "", paramsData = None, numOfLegs = None):
        try:
            responseData= None
            antennasInfo = []
            miscellaneousInfo = []
            towerMountsInfo = []

            if(paramType in ['PLATFORM','STANDOFF2ARM']):
                towerMountsInfo = TowerMountsDbService().getTowerMountsInfoByParams(paramsData,paramType)

                if(towerMountsInfo != None):
                    towerMountsInfo['OCRname'] = modelName
                    towerMountsInfo['DiscreteType'] = "Mount"
                    responseData = towerMountsInfo
                else:
                    responseData = {'OCRname':modelName, 'data':None}
                return responseData
            
            antennasInfo = AntennaUsDbService().getAntennaInfo(modelName)
            if(antennasInfo != None):
                antennasInfo['OCRname'] = modelName
                antennasInfo['DiscreteType'] = "Antenna"
                responseData = antennasInfo
            else:
                miscellaneousInfo = MiscellaneousDbService().getMiscellaneousInfo(modelName)
                if(miscellaneousInfo != None):
                    miscellaneousInfo['OCRname'] = modelName
                    miscellaneousInfo['DiscreteType'] = "Miscellaneous"
                    responseData = miscellaneousInfo
                else:
                    towerMountsInfo = TowerMountsDbService().getTowerMountsInfo(modelName)
                    
                    if(towerMountsInfo == None):
                        manufacturerName = ''
                        modelNameSection = ''
                        modelNameParams = modelName.split(" ")
                        if(len(modelNameParams)>1):
                            for index,mName in enumerate(modelNameParams):
                                manufacturerName = " ".join(modelNameParams[0:index+1])
                                modelNameSection = " ".join(modelNameParams[index+1:])
                                towerMountsInfo = TowerMountsDbService().getTowerMountsInfo(modelNameSection)
                                if(towerMountsInfo):
                                    break

                    if(towerMountsInfo != None):
                        towerMountsInfo['OCRname'] = modelName
                        towerMountsInfo['DiscreteType'] = "Mount"
                        responseData = towerMountsInfo
                    else:
                        # Check with Graphical_Description
                        OTDTerm = modelName
                        if("platform" in modelName.lower()):
                            OTDTerm = "Platform (" + str(numOfLegs) + "-Sided"

                        result = [p for p in utils.defaultMountMapping if p['OTD_Name'].lower() in OTDTerm.lower()]

                        if(len(result) > 0):
                            graphicalDescription = result[0]['DB_Name']
                            towerMountsInfo = TowerMountsDbService().getTowerMountsInfoByGraphicalDescription(graphicalDescription)
                            if(towerMountsInfo != None):
                                towerMountsInfo['OCRname'] = graphicalDescription
                                towerMountsInfo['DiscreteType'] = "Mount"
                                responseData = towerMountsInfo
                            else:
                                if(len(result) > 1):
                                    graphicalDescription = result[1]['DB_Name']
                                    towerMountsInfo = TowerMountsDbService().getTowerMountsInfoByGraphicalDescription(graphicalDescription)
                                    if(towerMountsInfo != None):
                                        towerMountsInfo['OCRname'] = graphicalDescription
                                        towerMountsInfo['DiscreteType'] = "Mount"
                                        responseData = towerMountsInfo
                                    else:
                                        responseData = {'OCRname':modelName, 'data':None}
                        else:
                            responseData = {'OCRname':modelName, 'data':None}

            return responseData
        
        except sqlite3.Error as e:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = e
            logger.exception(ErrorProcessingContent, extra={"response": data})

    def getDefaultMountPipeData(self):

        try:
            return AntennaUsDbService().getDefaultMountPipeData("Pipe2STD")

        except sqlite3.Error as e:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = e
            logger.exception(ErrorProcessingContent, extra={"response": data})

    def getFeedlineByModuleName(self, modelType, modelName, paramData = None):
        feedLineInfo = AntennaUsDbService().getFeedlineInfoByModelName(modelType, modelName,paramData)
        if(feedLineInfo != None):
            feedLineInfo['OCRname'] = modelName
            responseData = feedLineInfo
        else:
            responseData = {'OCRname':modelName, 'data':None}
        return responseData


    def getTowerMountByManufacturerModel(self, manufacturer, model):

        try:
            towerMountsInfo = TowerMountsDbService().getTowerMountsInfoByManufacturerAndModel(manufacturer, model)
            if(towerMountsInfo != None):
                towerMountsInfo['OCRname'] = manufacturer +" " + model
                towerMountsInfo['DiscreteType'] = "Mount"
                responseData = towerMountsInfo
            else:
                responseData = {'OCRname':manufacturer +" " + model, 'data':None}
            return responseData

        except sqlite3.Error as e:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = e
            logger.exception(ErrorProcessingContent, extra={"response": data})
    
    def getAntennaByManufacturerModel(self, manufacturer, model):

        try:
            antennaInfo = AntennaUsDbService().getAntennaByManufacturerModel(manufacturer, model)
            if(antennaInfo != None):
                antennaInfo['OCRname'] = manufacturer +" " + model
                antennaInfo['DiscreteType'] = "Antenna"
                responseData = antennaInfo
            else:
                responseData = {'OCRname':manufacturer +" " + model, 'data':None}
            return responseData

        except sqlite3.Error as e:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = e
            logger.exception(ErrorProcessingContent, extra={"response": data})
    
    def getAntennaByModelName(self, modelName):
        
        try:
            antennaInfo = AntennaUsDbService().getAntennaInfo(modelName)
            if(antennaInfo != None):
                responseData = antennaInfo
            else:
                responseData = {'data':None}
            return responseData

        except sqlite3.Error as error:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = error
            logger.exception(ErrorProcessingContent, extra={"response": data})

    def getPipeMountByPipeDescription(self, pipeDescription):

        try:
            pipeMountsInfo = AntennaUsDbService().getPipeMountByPipeDescription(pipeDescription)
            if(pipeMountsInfo != None):
                pipeMountsInfo['OCRname'] = pipeDescription
                pipeMountsInfo['DiscreteType'] = "Pipe Mount"
                responseData = pipeMountsInfo
            else:
                responseData = {'OCRname':pipeDescription, 'data':None}
            return responseData

        except sqlite3.Error as e:
            data = {'status': 'error',
                'log': ('({}) '+ ErrorProcessingContent)}
            data['data'] = e
            logger.exception(ErrorProcessingContent, extra={"response": data})
        