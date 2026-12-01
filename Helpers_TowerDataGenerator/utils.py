"""-----------------------------------------------------------------------------------------+
|
| $Source: src/Helpers/Helpers_TowerDataGenerator/utils.py $
|
| $Copyright: (c) 2023 Bentley Systems, Incorporated. All rights reserved. $
|
+-----------------------------------------------------------------------------------------"""


from Helpers.Common.constantMessages import *
from Helpers.Common.readAppSettings import *
from Helpers.Common.functions import buildResponsePayload
import re
import math
import datetime
from sympy import Point3D, Line3D, Segment3D, false,symbols
import numpy as np
from numpy import ones,vstack
from numpy.linalg import lstsq
from LIB.Common.lines import straightLineEq
import traceback
from pyproj import Proj, transform
from enum import Enum
import logging

logger = logging.getLogger(__name__)

# feetsToInchConversionFactor = 0.3048
inchToFeetConversionFactor = 0.08333333
feetsToMetersConversionFactor = 0.3048
inchToMetersConversionFactor = 0.0254
feetsToInchConversionFactor = 12
metersToFeetsConversionFactor = 3.281
metersToInchConversionFactor = 39.37
milimeterstoFeetConversionFactor = 0.00328084
milimeterstoInchConversionFactor = 25.4
defaultPipeLength = 6
lbsToKgsConversionFactor = 0.453592

fileProcessingWorkFlowStepId = 24
preReconcileDataWorkFlowStepId = 25
reconciledDataWorkFlowStepId = 26
designModelWorkFlowStepId = 27
iModelCreatedWorkFlowStepId = 28

workFlowInProgessId = 1
workFlowCompletedId = 2
workFlowFailedId = 3

defaultMountMapping = [
    {"OTD_Name":"Sector Mount" , "DB_Name":"SECTORMT"},
    {"OTD_Name":"Standoff (2 arms)" , "DB_Name":"STANDOFF2ARM"},
    {"OTD_Name":"Platform (3-Sided)" , "DB_Name":"PLATFORM3SD"},
    {"OTD_Name":"T-Arm" , "DB_Name": "TARM"},
    {"OTD_Name":"Pipe Mount" , "DB_Name": "PIPEMT"},
    {"OTD_Name":"Framed Platform (3-Sided)" , "DB_Name":"FRAMEDPLTF3"},
    {"OTD_Name":"Sector Frame" , "DB_Name":"SECTORMT"},
    {"OTD_Name":"Platform (4-Sided)" , "DB_Name":"PLATFORM4SD"},
    {"OTD_Name":"Framed Platform (4-Sided)" , "DB_Name":"FRAMEDPLTF4"},
    {"OTD_Name":"None" , "DB_Name":"NONE"},
]

openTowerLocationAngles = {
    "3": {"LegA": 0, "LegB": 120, "LegC": 240, "FaceA": 300, "FaceB": 60, "FaceC": 180},
    "4": {"LegA": 0, "LegB": 90, "LegC": 180, "LegD": 270, "FaceA": 315, "FaceB": 45, "FaceC": 135, "FaceD": 225}
}

def strToFloat(fieldValue):
    return round(float(fieldValue),3)

def feetsToInchConversion(fieldValue, panelId=None):
    if panelId:
        fieldValue = fieldValue.replace(panelId, '')
    
    replacedValue = fieldValue.replace(" ", "")
    replacedValue = replacedValue.replace('"', '')
    returnValue = 0

    if replacedValue == "":
        return str("{:.3f}".format(round(returnValue, 3)))

    splitValue = re.split("'|-",replacedValue)
    if(splitValue[0] == '' and replacedValue[0] == '-'):
        splitValue[0] = replacedValue.replace("'", '')
    incValue01 = splitValue[0].split('/')

    if(len(incValue01)>1):
        diviserValue = strToFloat(incValue01[0])
        if(diviserValue == 0):
            returnValue = 0
        else:
            returnValue = strToFloat(incValue01[0])/diviserValue/12
    else:    
        if splitValue[0]:
            decimalSplit = splitValue[0].split(".")
            if(len(decimalSplit) > 2):
                returnValue = strToFloat(decimalSplit[0]+'.' +decimalSplit[1])
            else:
                returnValue = strToFloat(splitValue[0])

    
    if len(splitValue)>2:
        if splitValue[2] != '':
            incValue = splitValue[2].split('/')
            if(len(incValue)>1):
                diviserValue = strToFloat(incValue[1])
                if(diviserValue == 0):
                    returnValue += 0
                else:
                    returnValue += strToFloat(incValue[0])/diviserValue/12
            else:
                returnValue += strToFloat(splitValue[2])/12
        else:
            if splitValue[1] != '':
                incValue = splitValue[1].split('/')
                if(len(incValue)>1):
                    diviserValue = strToFloat(incValue[1])
                    if(diviserValue == 0):
                        returnValue += 0
                    else:
                        returnValue += strToFloat(incValue[0])/diviserValue/12
                else:
                    returnValue += strToFloat(splitValue[1])/12
            else:
                returnValue += 0
    elif(len(splitValue) > 1 and len(splitValue) <= 2 and splitValue[1] != ''):
        incValue = splitValue[1].split('/')
        if(len(incValue)>1):
            diviserValue = strToFloat(incValue[1])
            if(diviserValue == 0):
                returnValue += 0
            else:
                returnValue += strToFloat(incValue[0])/diviserValue/12
        else:
            returnValue += strToFloat(splitValue[1])/12

    if returnValue == '':
        returnValue = 0
    
    # valueToReturn = str(float("{:.3f}".format(round(returnValue, 2))))
    valueToReturn = str("{:.3f}".format(round(returnValue, 3)))
    return valueToReturn

def cleanUnicodeFromText(str):
    str_en = str.encode("ascii", "ignore")
    str_de = str_en.decode()
    result = str_de.replace("\n", "").replace('\"', '"').replace("\"", '"')
    return result

def roundOffValue(val):
    #return val
    return round(float(val)+ 10 - 10,2)

def generateCoordniates(nodeIndex, angle, radius,elevation, temp_id = None, bearingAngle = 0):
    try:
        # global nodeIndex
        angle = angle + bearingAngle
        theta = angle * math.pi/180
        sinTheta = math.sin(theta)
        cosTheta = math.cos(theta)
        nodeObj = None

        if(nodeIndex != 'None'):
            nodeObj = {'id':nodeIndex,'x': roundOffValue(radius * sinTheta),'y': roundOffValue(elevation),'z': -1 * roundOffValue(radius * cosTheta)}
        else:
            nodeObj = {'x': roundOffValue(radius * sinTheta),'y': roundOffValue(elevation),'z': -1 * roundOffValue(radius * cosTheta)}

        if(temp_id!=None):
            nodeObj['temp_id'] = temp_id

        return nodeObj
    except Exception as error:
        error_msg = error
        return None

def generateCoordniatesWithTilt(nodeIndex, angle, radius,elevation, temp_id = None, bearingAngle = 0):
    try:
        # global nodeIndex
        angle = angle + bearingAngle
        theta = angle * math.pi/180
        sinTheta = math.sin(theta)
        cosTheta = math.cos(theta)
        nodeObj = None

        if(nodeIndex != 'None'):
            nodeObj = {'id':nodeIndex,'x': roundOffValue(radius * sinTheta),'y': roundOffValue(elevation),'z': -1 * roundOffValue(radius * cosTheta)}
        else:
            nodeObj = {'x': roundOffValue(radius * sinTheta),'y': roundOffValue(elevation),'z': -1 * roundOffValue(radius * cosTheta)}

        if(temp_id!=None):
            nodeObj['temp_id'] = temp_id

        return nodeObj
    except Exception as error:
        error_msg = error
        return None

def lineIntersection(pt1,pt2,pt3,pt4):
    p1, p2, p3, p4 = Point3D(pt1['x'], pt1['y'], pt1['z'], evaluate=False), Point3D(pt2['x'], pt2['y'], pt2['z'], evaluate=False), Point3D(pt3['x'], pt3['y'], pt3['z'], evaluate=False), Point3D(pt4['x'], pt4['y'], pt4['z'], evaluate=False)
    
    try:
        l1 = Line3D(p1, p2)
        s1 = Segment3D(p3, p4)
        l2 = Line3D(p3, p4)
        showIntersection = l1.intersection(l2)
    
        if(len(showIntersection)):
            return {'x':float(showIntersection[0].x), 'y':float(showIntersection[0].y),'z':float(showIntersection[0].z)}
        else:
            a1 = np.array([pt1['x'], pt1['y'],pt1['z']])
            a2 = np.array([pt2['x'], pt2['y'],pt2['z']])
            a3 = np.array([pt3['x'], pt3['y'],pt3['z']])
            a4 = np.array([pt4['x'], pt4['y'],pt4['z']])
            intersection1, intersection2, distance = closestDistanceBetweenLines(a1,a2,a3,a4)
            pA = [float(format(intersection1[0], '.4f')), float(format(intersection1[1], '.4f')), float(format(intersection1[2], '.4f'))]
            pB = [float(format(intersection2[0], '.4f')), float(format(intersection2[1], '.4f')), float(format(intersection2[2], '.4f'))]
            if(pA == pB or round(distance) == 0):
                return {'x':pA[0],'y':pA[1],'z':pA[2]}
            a, b = symbols('a b')
            return {'x':0,'y':0,'z':0}
    except Exception as e: 
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return {'x':0,'y':0,'z':0}


def project_point_online(pt1,pt2,pt3):
    p1, p2, p3 = Point3D(pt1['x'], pt1['y'], pt1['z'], evaluate=False), Point3D(pt2['x'], pt2['y'], pt2['z'], evaluate=False), Point3D(pt3['x'], pt3['y'], pt3['z'], evaluate=False)
    try:
        l1 = Line3D(p1, p2)
        point_of_projection = l1.projection(p3)
        if(len(point_of_projection)):
            return {'x':float(point_of_projection[0]), 'y':float(point_of_projection[1]),'z':float(point_of_projection[2])}
        return point_of_projection
    except Exception as e: 
        return {'x':0,'y':0,'z':0}

def closestDistanceBetweenLines(a0,a1,b0,b1,clampAll=False,clampA0=False,clampA1=False,clampB0=False,clampB1=False):

    ''' Given two lines defined by numpy.array pairs (a0,a1,b0,b1)
        Return the closest points on each segment and their distance
    '''

    # If clampAll=True, set all clamps to True
    #if clampAll:
    clampA0=True
    clampA1=True
    clampB0=True
    clampB1=True


    # Calculate denomitator
    A = a1 - a0
    B = b1 - b0
    magA = np.linalg.norm(A)
    magB = np.linalg.norm(B)
    
    _A = A / magA
    _B = B / magB
    
    cross = np.cross(_A, _B)
    denom = np.linalg.norm(cross)**2
    
    
    # If lines are parallel (denom=0) test if lines overlap.
    # If they don't overlap then there is a closest point solution.
    # If they do overlap, there are infinite closest positions, but there is a closest distance
    if not denom:
        d0 = np.dot(_A,(b0-a0))
        
        # Overlap only possible with clamping
        if clampA0 or clampA1 or clampB0 or clampB1:
            d1 = np.dot(_A,(b1-a0))
        
            # Is segment B before A?
            if d0 <= 0 >= d1:
                if clampA0 and clampB1:
                    if np.absolute(d0) < np.absolute(d1):
                        return a0,b0,np.linalg.norm(a0-b0)
                    return a0,b1,np.linalg.norm(a0-b1)
                
                
            # Is segment B after A?
            elif d0 >= magA <= d1:
                if clampA1 and clampB0:
                    if np.absolute(d0) < np.absolute(d1):
                        return a1,b0,np.linalg.norm(a1-b0)
                    return a1,b1,np.linalg.norm(a1-b1)
                
                
        # Segments overlap, return distance between parallel segments
        return None,None,np.linalg.norm(((d0*_A)+a0)-b0)
    


    # Lines criss-cross: Calculate the projected closest points
    t = (b0 - a0)
    detA = np.linalg.det([t, _B, cross])
    detB = np.linalg.det([t, _A, cross])

    t0 = detA/denom
    t1 = detB/denom

    pA = a0 + (_A * t0) # Projected closest point on segment A
    pB = b0 + (_B * t1) # Projected closest point on segment B


    # Clamp projections
    if clampA0 or clampA1 or clampB0 or clampB1:
        if clampA0 and t0 < 0:
            pA = a0
        elif clampA1 and t0 > magA:
            pA = a1
        
        if clampB0 and t1 < 0:
            pB = b0
        elif clampB1 and t1 > magB:
            pB = b1
            
        # Clamp projection A
        if (clampA0 and t0 < 0) or (clampA1 and t0 > magA):
            dot = np.dot(_B,(pA-b0))
            if clampB0 and dot < 0:
                dot = 0
            elif clampB1 and dot > magB:
                dot = magB
            pB = b0 + (_B * dot)
    
        # Clamp projection B
        if (clampB0 and t1 < 0) or (clampB1 and t1 > magB):
            dot = np.dot(_A,(pB-a0))
            if clampA0 and dot < 0:
                dot = 0
            elif clampA1 and dot > magA:
                dot = magA
            pA = a0 + (_A * dot)

    
    return pA,pB,np.linalg.norm(pA-pB)


def lineEquation(topWidth, bottomWidth, topElevation,bottomElevation,currentElevation):
    try:
        if(topWidth == bottomWidth):
            return topWidth
        points = [(0,0),(bottomWidth - topWidth,topElevation - bottomElevation)]
        x_coords, y_coords = zip(*points)
        A = vstack([x_coords,ones(len(x_coords))]).T
        m, c = lstsq(A, y_coords)[0]
        new_width = bottomWidth - (currentElevation - bottomElevation - c)/(m) 
        return new_width
    except Exception as e:
        error_msg = e
        return topWidth

def extract(lst,index):
    return list(list(zip(*lst))[index])


def convertFeetsToMeters(val):
    try:
        if(val == '-'):
            return 0
        return float(val) * feetsToMetersConversionFactor
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0

def convertInchToMeters(val):
    if(val == '-' or val == ''):
        return 0
    return float(val) * inchToMetersConversionFactor

def convertFeetsToInch(val):
    if(val == '-' or val == ''):
        return 0
    return float(val) * 12

def isfloat(num):
    try:
        float(num)
        return True
    except ValueError:
        return False
    
def cleanTowerElevation(elevation, panelInitial, noOfPanels, panelIndex=1):
    panelId = ''
    towerElevation = elevation
    if elevation != '':
        charIndex = len(panelInitial) + len(str(noOfPanels))
        if len(elevation) <= charIndex:
            if panelInitial in elevation:
                panelId = elevation
                towerElevation = '0-0'
        else:
            spaceCharacter = elevation[ len(panelInitial) + len(str(noOfPanels))]
            if spaceCharacter == ' ':
                splitValue = elevation.split(" ")
                panelId = splitValue[0]
                towerElevation = ' '.join(splitValue[1:]).strip()
            else:
                for x in range(panelIndex, noOfPanels + 1):
                    searchPanelId = panelInitial + str(x)
                    searchResult = re.search(searchPanelId, elevation)
                    if searchResult is not None:
                        panelId = searchPanelId
                        splitValue = elevation.split(searchPanelId)
                        if len(splitValue) > 1:
                            towerElevation = ''.join(splitValue[1:]).strip()
                        break

    
    return  panelId, towerElevation

def cleanPipeData(pipeData):
    pipeDimension = pipeData.upper().split(' ')[0].split('X')[0]
    pipeDimensionData = pipeDimension.split("'")
    if(len(pipeDimensionData)>1):
        return pipeDimensionData[0],pipeDimensionData[1]
    return "",""

def mountNameMappingWithOTD(mountName):

    res = next((sub for sub in defaultMountMapping if sub['DB_Name'] == mountName), None)

    if(res):
        return res["OTD_Name"]
    return mountName


'''mountMapping = [
    {"As_Built_Name":"Sector Mount" , "DB_Name":"SECTORMT", "Catalog_Name": "sectorframe"},
    {"As_Built_Name":"Standoff" , "DB_Name":"STANDOFF2ARM", "Catalog_Name": "standoff"},
    {"As_Built_Name":"T-Arm" , "DB_Name":"TArm", "Catalog_Name": "tarm"},
    {"As_Built_Name":"Low Profile Platform" , "DB_Name":"Platform", "Catalog_Name": "platform"},
]'''

mountMapping = [
        {"As_Built_Name":"Sector Mount" , "DB_Name":"SectorFrame", "Catalog_Name": "sectorframe", "Sides":1, "Faces":1},
        {"As_Built_Name":"Sector Frame" , "DB_Name":"SectorFrame", "Catalog_Name": "sectorframe", "Sides":1, "Faces":1},
        {"As_Built_Name":"Platform (3-sided)" , "DB_Name":"LowProfilePlatform", "Catalog_Name": "platform", "Sides":3, "Faces":3},
        {"As_Built_Name":"Platform (4-sided)" , "DB_Name":"LowProfilePlatform", "Catalog_Name": "platform", "Sides":4, "Faces":4},
        {"As_Built_Name":"Framed Platform (3-sided)" , "DB_Name":"LowProfilePlatform", "Catalog_Name": "platform", "Sides":3, "Faces":3},
        {"As_Built_Name":"Framed Platform (4-sided)" , "DB_Name":"LowProfilePlatform", "Catalog_Name": "platform", "Sides":4, "Faces":4},
        {"As_Built_Name":"Circular Platform (3-sided)" , "DB_Name":"CircularPlatform", "Catalog_Name": "platform", "Sides":3, "Faces":3},
        {"As_Built_Name":"Circular Platform (4-sided)" , "DB_Name":"CircularPlatform", "Catalog_Name": "platform", "Sides":4, "Faces":4},
        {"As_Built_Name":"Framed Circular Platform (3-sided)" , "DB_Name":"FramedCircularPlatform", "Catalog_Name": "platform", "Sides":3, "Faces":3},
        {"As_Built_Name":"Framed Circular Platform (4-sided)" , "DB_Name":"FramedCircularPlatform", "Catalog_Name": "platform", "Sides":4, "Faces":4},
        {"As_Built_Name":"Sidearm" , "DB_Name":"SideArm", "Catalog_Name": "sidearm","Sides":1, "Faces":0},
        {"As_Built_Name":"T-Arm" , "DB_Name":"TArm", "Catalog_Name": "tarm", "Sides":1, "Faces":1},
        {"As_Built_Name":"Standoff" , "DB_Name":"Standoff","Catalog_Name": "standoff", "Sides":1, "Faces":0},
        {"As_Built_Name":"standoff" , "DB_Name":"Standoff","Catalog_Name": "standoff", "Sides":1, "Faces":0},
        {"As_Built_Name":"Standoff (2 arms)" , "DB_Name":"Standoff","Catalog_Name": "standoff", "Sides":1, "Faces":0},
        {"As_Built_Name":"Starmount" , "DB_Name":"StarMount","Catalog_Name": "starmount", "Sides":1, "Faces":0},
        {"As_Built_Name":"Pipe Mount" , "DB_Name":"PipeMount","Catalog_Name": "pipemount", "Sides":1, "Faces":0},
        {"As_Built_Name":"None" , "DB_Name":"None","Catalog_Name": "none", "Sides":0, "Faces":0},
    ]


def mountNameMappingWithBuiltModel(mountName):

    res = next((sub for sub in mountMapping if (sub['As_Built_Name']).lower() == mountName.lower()), None)

    if(res):
        return res
    return mountName

def mountNameMappingWithDBName(mountName):

    res = next((sub for sub in mountMapping if sub['DB_Name'] == mountName), None)

    if(res):
        return res
    return mountName

def mountCatalogName(mountName):
    res = next((sub for sub in mountMapping if (sub['DB_Name']).lower() in (mountName).lower()), None)

    if(res):
        return res["Catalog_Name"]
    return mountName
    
def convertFloatToCorrectDecimal(fieldValue):
    fieldValue = float(fieldValue)
    return "{0}".format((round(fieldValue, 2) if fieldValue % 1 else int(fieldValue)))


def convertInchToFeets(val):
    if(val == '-' or val == ''):
        return 0
    return float(val) / feetsToInchConversionFactor


def calculateGeographicLocation(locationText):
    spaceSplitValues = locationText.split()
    locationTextValue = ""
    for index, value in enumerate(spaceSplitValues):
        cleansedValue = (re.sub('[^A-Za-z0-9]+', ' ', value))
        cleansedSplitValue = cleansedValue.split(" ")
        while ("" in cleansedSplitValue):
                cleansedSplitValue.remove("")
        locationTextValue += ".".join(cleansedSplitValue) + " " if index < len(spaceSplitValues) else ''
        
    locationTextValueSplit = locationTextValue.split()
    degress = 0
    minute = 0
    seconds = 0

    degress = float((locationTextValueSplit[0])*1)
    minute = float("{:.2f}".format(float(locationTextValueSplit[1]) / 60))
    seconds = float("{:.2f}".format(float(locationTextValueSplit[2]) / 3600))
    

    return str(degress + minute + seconds)



def convertMetersToFeets(val):
    try:
        if(val == '-'):
            return 0
        return float(val) * metersToFeetsConversionFactor
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0

def convertMetersToInch(val):
    try:
        if(val == '-'):
            return 0
        return float(val) * metersToInchConversionFactor
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0

def convertMetersData(val):
    try:
        if(val == '-'):
            return 0
        return float(val)
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0

def addGeometrySection(sectionGeometryInfo, section):
    try:
        id = str(len(sectionGeometryInfo) + 1)
        returnedId = id
        if len(sectionGeometryInfo) > 0:
            result = list(filter(lambda x: x["Name"] == section['Name'] , sectionGeometryInfo))
            if len(result) > 0:
                if section['Name'] == 'HollowCircleProfile':
                    listResult = list(filter(lambda x: x['Radius'] == section['Radius'], result))
                    if len(listResult) == 0:
                        section['ID'] = id
                        sectionGeometryInfo.append(section)
                    else:
                        returnedId = listResult[0]['ID']
                elif section['Name'] == 'LShapeProfile':
                    listResult = list(filter(lambda x: x['Depth'] == section['Depth'] and x['Thickness'] == section['Thickness'], result))
                    if len(listResult) == 0:
                        section['ID'] = id
                        sectionGeometryInfo.append(section)
                    else:
                        returnedId = listResult[0]['ID']
                elif section['Name'] == 'AttachmentProfile':
                    listResult = list(filter(lambda x: x['Width'] == section['Width'] and x['Depth'] == section['Depth'], result))
                    if len(listResult) == 0:
                        section['ID'] = id
                        sectionGeometryInfo.append(section)
                    else:
                        returnedId = listResult[0]['ID']
                else:
                    if "tableName" in section:
                        if result[0]["tableName"] == "RoundHSSPipeSection":
                            listResult = list(filter(lambda x: x['OuterDiameter'] == section['OuterDiameter'] and x['InnerDiameter'] == section['InnerDiameter'], result))
                        elif result[0]["tableName"] == "ChannelSection":
                            listResult = list(filter(lambda x: x['Width'] == section['Width'] and x['Depth'] == section['Depth'] and x['WebThickness'] == section['WebThickness'] and x['FlangeWidth'] == section['FlangeWidth']  and x['FlangeThickness'] == section['FlangeThickness'], result))
                        elif result[0]["tableName"] == "RectangularHSSTubeSection":
                            listResult = list(filter(lambda x: x['Width'] == section['Width'] and x['Depth'] == section['Depth'] and x['Tnom'] == section['Tnom'], result))
                        elif result[0]["tableName"] == "RodSection":
                            listResult = list(filter(lambda x: x['Diameter'] == section['Diameter'], result))
                        elif result[0]["tableName"] == "W_M_S_HP_Section":
                            listResult = list(filter(lambda x: x['WebThickness'] == section['WebThickness'] and x['Depth'] == section['Depth'] and x['FlangeWidth'] == section['FlangeWidth'] and x['FlangeThickness'] == section['FlangeThickness'] , result))
                        else:
                            listResult = list(filter(lambda x: x['Width'] == section['Width'] and x['Depth'] == section['Depth'] and x['Thickness'] == section['Thickness'], result))
                        if len(listResult) == 0:
                            section['ID'] = id
                            sectionGeometryInfo.append(section)
                        else:
                            returnedId = listResult[0]['ID']
                    else:
                        if section["Name"] == "RB":
                            listResult = list(filter(lambda x: x['Diameter'] == section['Diameter'], result))
                        elif section["Name"].lower() == "pipe":
                            listResult = list(filter(lambda x: x['OuterDiameter'] == section['OuterDiameter'] and x['InnerDiameter'] == section['InnerDiameter'], result))
                        else:
                            listResult = list(filter(lambda x: x['Width'] == section['Width'] and x['Depth'] == section['Depth'] and x['Thickness'] == section['Thickness'], result))
                        if len(listResult) == 0:
                            section['ID'] = id
                            sectionGeometryInfo.append(section)
                        else:
                            returnedId = listResult[0]['ID']

            else:
                section['ID'] = id
                sectionGeometryInfo.append(section)
        else:
            section['ID'] = id
            sectionGeometryInfo.append(section)
        return sectionGeometryInfo, returnedId
    except Exception as e:
        py_error = str(traceback.format_exc())
        logger.exception(UnexpectedErrorMessage, extra={"status_code": 500, "data": py_error})
        return buildResponsePayload(status='error',status_code=500, data=py_error, message=UnexpectedErrorMessage)
        

def plotPointAtDistanceOnLine(pointA, pointB, distance):
    try:
    #     let lineDistnace = Math.sqrt(Math.pow((pointB['x'] - pointA['x']), 2) + Math.pow((pointB['y'] - pointA['y']), 2))
	#     console.log(`lineDistnace: ${lineDistnace}`)
        lineDistnace = np.sqrt(pow(pointB[0] - pointA[0], 2) + pow(pointB[1] - pointA[1], 2) + pow(pointB[2] - pointA[2], 2))
        distRatio = distance / lineDistnace
        #  ((1 - distRatio) * pointA['x']) + (distRatio * pointB['x'])
        newX = (( 1 - distRatio) * pointA[0]) + (distRatio * pointB[0])
        newY = (( 1 - distRatio) * pointA[1]) + (distRatio * pointB[1])
        newZ = (( 1 - distRatio) * pointA[2]) + (distRatio * pointB[2])
        return np.array([newX, newY, newZ])
    except Exception as e:
        data = {'status': 'error',
            'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return []
    

def construcPerpendiclarAtGivenPoint(pointA, pointB, dist):
    try:
        x1 = float(pointA[0])
        z1 = float(pointA[2])
        x2 = float(pointB[0])
        z2 = float(pointB[2])
        slope = float(0)
        yDiff = (z2) - (z1)
        xDiff = (x2) - (x1)
        if xDiff != slope:
            slope = yDiff / xDiff
            if abs(slope) != float(0):
                perSlope = - (1/slope)
                cos = math.cos(math.atan(perSlope))
                sin = math.sin(math.atan(perSlope))
                firstPoint = np.array([x2 + 2*cos, pointB[1], z2 + 2*sin])
                secondPoint = np.array([x2 - 2*cos, pointB[1], z2 - 2*sin])
                return firstPoint, secondPoint
            else:
                firstPoint = np.array([x2, pointB[1], z2 + 3])
                secondPoint = np.array([x2, pointB[1], z2 - 3])
                return firstPoint, secondPoint
        else:
            firstPoint = np.array([x2, pointB[1], z2 + 3])
            secondPoint = np.array([x2, pointB[1], z2 - 3])
            return firstPoint, secondPoint

    except Exception as e:
        data = {'status': 'error',
            'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})



def processDataAndPopulateAllNullValues(collector):
    for data in collector:
        for key in data:
            if data[key] == '':
                # find collector object containing key valye
                objContainingValue = None
                for obj in collector:
                    if obj[key] != '':
                        objContainingValue = obj
                if objContainingValue:
                    data[key] = objContainingValue[key]
    return collector


def cleanDescription(description):

    # if "pipe mount" in description.lower():
    #     wordindex = description.lower().index("pipe mount")
    #     if wordindex != 0:
    #         description = description[:wordindex].strip()
    if "**" in description:
        charCount = description.count("**")
        rangeLimit = math.ceil(charCount/ 2)
        for i in range(0, rangeLimit):
            charList = [m.start() for m in re.finditer(r"\*\*", description)]
            startIndex = None
            endIndex = None
            if len(charList) > 0:
                startIndex = charList[0]
                if len(charList) > 1:
                    endIndex  = charList[1]
                if endIndex is not None:
                    description = ((description[:startIndex]).strip() +' '+ (description[(endIndex + 2): ]).strip()).strip()
                elif startIndex is not None:
                    description = (description[:startIndex]).strip()    
    elif "*" in description:
        charCount = description.count("*")
        rangeLimit = math.ceil(charCount/ 2)
        for i in range(0, rangeLimit):
            charList = [m.start() for m in re.finditer(r"\*", description)]
            startIndex = None
            endIndex = None
            if len(charList) > 0:
                startIndex = charList[0]
                if len(charList) > 1:
                    endIndex  = charList[1]
                
                if endIndex is not None:
                    description = ((description[:startIndex]).strip()+' '+ (description[(endIndex + 1): ]).strip()).strip()
                elif startIndex is not None:
                    description = (description[:startIndex]).strip()  

    if '"' in description:
        description = description.replace('"', '')
    return description


def getMultiOffsets(offset):
    charList = [m.start() for m in re.finditer(r"\.", offset)]
    # Old code
    # firstOffset = offset[:charList[0]] + offset[charList[0]:(charList[0] + 4)]
    # secondOffset = offset[(charList[0] + 4):]

    # New Code
    firstOffset = offset
    secondOffset = ''
    thirdOffset = ''
    if len(charList) > 0:
        firstOffset = offset[:charList[0]] + offset[charList[0]:(charList[0] + 4)]
        if len(charList) > 2:
            secondOffset = offset[(charList[0] + 4):charList[1]] + offset[charList[1]:(charList[1] + 4)]
            thirdOffset = offset[(charList[1] + 4):]
        else:
            secondOffset = offset[(charList[0] + 4):]
    else:
        firstOffset = offset

    if(firstOffset.count("/")):
        firstOffset = feetsToInchConversion(firstOffset)
    if(secondOffset.count("/")):
        secondOffset = feetsToInchConversion(secondOffset)
    if(thirdOffset.count("/")):
        thirdOffset = feetsToInchConversion(thirdOffset)
    return firstOffset, secondOffset, thirdOffset


def convertToClosetFloor(value):
    convertedValue = str((float(value) * 100) / 100)
    splitValue = convertedValue.split(".")
    finalValue = splitValue[0]
    if len(splitValue) > 1:
        comparedValue = str('0' * len(splitValue[1]))
        if comparedValue != splitValue[1]:
            finalValue += '.'+splitValue[1]
    return finalValue

def convertStringValueToNumber(value):
    feetSplit = value.split("'")
    returnValue = value
    if len(feetSplit) > 0 :
        feetValue = feetSplit[0]
        inchValue = ''
        if len(feetSplit) > 1 and feetSplit[1] != '':
            
            inchValue = str("{:.3f}".format(round(int(feetSplit[1])/12, 3)))

        returnValue = feetValue + inchValue
    return returnValue 

def getRoundSectionSize(sizeVal):
    currentVal =sizeVal.split(' ')
    valInInches = 0
    for val in currentVal:
        if(val.isnumeric()):
            valInInches += float(val)
        else:
            searchResult = re.search('[a-zA-Z]', val)
            if searchResult is None:
                valInInches += eval(val)
            else:
                angleSize =val.lower.split('x')
                for newVal in angleSize:
                    re.sub('[a-z]','',newVal)
                    if(newVal.isnumeric()):
                        valInInches += float(newVal)
                    else:
                        valInInches += eval(newVal)
    return valInInches

def getAngleSectionSize(sizeVal):
    width, depth,thickness = -1,-1,-1

    searchResult = re.search('[a-zA-Z]', sizeVal)
    if searchResult is not None:
        valInInches = 0
        angleSize = sizeVal.lower().split('x')
        for newVal in angleSize:
            newVal = re.sub('[a-z]','',newVal)
            if(newVal.isnumeric()):
                valInInches = float(newVal)
            else:
                valInInches = eval(newVal)

            if(width == -1):
                width = valInInches
            elif(depth == -1):
                depth = valInInches
            elif(thickness == -1):
                thickness = valInInches
    return width,depth,thickness

def findAngleBetweenVectors(vector1, vector2, lateral_vector):
    try:
        v1 = np.array([lateral_vector[0], lateral_vector[2]])
        v2 = np.array([vector2[0],  vector2[2]])
        a = v1[0]
        b = v1[1]
        c = v2[0]
        d = v2[1]
        dotProduct = a*c + b*d
            # for three dimensional simply add dotProduct = a*c + b*d  + e*f 
        modOfVector1 = math.sqrt( a*a + b*b)*math.sqrt(c*c + d*d) 
            # for three dimensional simply add modOfVector = math.sqrt( a*a + b*b + e*e)*math.sqrt(c*c + d*d +f*f) 
        angle = dotProduct/modOfVector1
        angleInDegree = math.degrees(math.acos(angle))
        if lateral_vector[2] > vector2[2]:
            return angleInDegree * -1
        else:
            if angleInDegree > 180:
                return angleInDegree * -1
            else:
                return angleInDegree
    except Exception as e:
        data = {'status': 'error',
            'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0
    
def Rx(theta):
    return np.matrix(
        [[1, 0, 0],[0, math.cos(theta),-math.sin(theta)],[0, math.sin(theta), math.cos(theta) ]])

def Ry(theta):
    return np.matrix(
        [[math.cos(theta) , 0, math.sin(theta)],[0,1,0],[-math.sin(theta), 0, math.cos(theta)]])

def Rz(theta):
    return np.matrix(
        [[math.cos(theta),-math.sin(theta),0],[math.sin(theta) , math.cos(theta),0],[0,0 ,1]])

def exponentialToFloat(val):
        exp_number = "{:e}".format(val) 
  
        # Converting it to float data type 
        return float(exp_number)

def getCurrentDateInUTC():
    d = datetime.datetime.utcnow()
    utcDate = str(d.year) + str(d.month).zfill(2) + str(d.day).zfill(2) + str(d.hour).zfill(2) + str(d.minute).zfill(2) + str(d.second).zfill(2)
    return utcDate

def messageOut(status, outData, Message = ''):
    data = {'status': status,
            'log': ('({}) '+ Message).format(datetime.datetime.now().strftime("%Y/%m/%d %H:%M:%S")),
            'message':Message}
    data['data'] = outData
    return data


def Rx(theta):
    return np.matrix([[1, 0, 0],[0, math.cos(theta),-math.sin(theta) ],[0, math.sin(theta), math.cos(theta) ]])
def Ry(theta):
    return np.matrix([[math.cos(theta) , 0, math.sin(theta)],[0 , 1, 0],[-math.sin(theta), 0, math.cos(theta)]])
def Rz(theta):
    return np.matrix([[math.cos(theta) , -math.sin(theta), 0 ],[math.sin(theta) , math.cos(theta) , 0 ],[0 , 0 , 1 ]])

def calcTowerCenter(towerData,altitude):
    """ calculate x,y,z coordinates of the center of the tower at a certain altitude """
    return [(altitude)*math.tan(math.radians(float(towerData["Tower Tilt X"]))),
            (altitude)*math.tan(math.radians(float(towerData["Tower Tilt Y"]))),
            altitude]

def calcTowerCenterAsBuilt(towerData,altitude):
    """ calculate x,y,z coordinates of the center of the tower at a certain altitude """
    return [towerData.base_center[0] + (altitude - towerData.base_altitude)*math.tan(math.radians(towerData.tower_tilt_x)),
            towerData.base_center[1] + (altitude - towerData.base_altitude)*math.tan(math.radians(towerData.tower_tilt_y)),
            altitude]

def calcLegAsBuilt(bottomNode,topNode,data):

    tempBottomNode = [float(bottomNode["x"]),-1 * float(bottomNode["z"]),float(bottomNode["y"])]
    tempTopNode = [float(topNode["x"]),-1 * float(topNode["z"]),float(topNode["y"])]

    tempLegCoord = np.array([tempBottomNode,tempTopNode])
    tempLegCoord = ((tempLegCoord) *Rx(math.radians(data["Tower Tilt Y"])) *Ry(-math.radians(data["Tower Tilt X"])))
    tempLegCoord = tempLegCoord.tolist()
    bottomNode["x"] = tempLegCoord[0][0]
    bottomNode["y"] = tempLegCoord[0][2]
    bottomNode["z"] = -1 * tempLegCoord[0][1]
    topNode["x"] = tempLegCoord[1][0]
    topNode["y"] = tempLegCoord[1][2]
    topNode["z"] = -1 * tempLegCoord[1][1]

    return bottomNode,topNode

def getLegsCoordinatesAtAltitude(towerData,altitude,radius_offset=0,legAngle=None):
    """ get the legs coordinates at a specific altitude

    Args:
        towerData: tower information from strucureDetection module
        altitude: elevation above sea level
        radius_offset: Defaults to 0.
    """
    baseCenter = np.array([towerData.base_center[0],towerData.base_center[1],towerData.base_altitude]) 
    leg_coords = [] 
    if towerData.type == 'lattice' or towerData.type == 'guyed': 
        # identify the vertical segment of analysis 
        section_idx = None
        if len(towerData.tower_vertical_segments) > 0:
            for j,section in enumerate(towerData.tower_vertical_segments):
                if section['altitude_bottom'] <= altitude < section['altitude_top']:
                    section_idx = j
        # sraight line equation that define the tower width
        if section_idx != None:
            section = towerData.tower_vertical_segments[section_idx]
            m,b = straightLineEq([(section['width_bottom'],section['altitude_bottom']),(section['top_width'],section['altitude_top'])])
        else:
            m,b = straightLineEq([(towerData.base_width,towerData.base_altitude),(towerData.top_width,towerData.top_altitude)])
        # width at a specific altitude
        w = (altitude-b)/m
        if legAngle is not None:
            legAngle = math.radians(legAngle) 
        for i in range(int(towerData.nLegs)):            
            leg_angle = (math.radians(towerData.bearing) + (2*math.pi/towerData.nLegs)*i) %(2*math.pi)
            # tower radius - distance from center to leg
            r = ((w/2)/math.sin(math.pi/towerData.nLegs))+radius_offset                                   
            [x,y,z] = [towerData.base_center[0] + r*math.sin(leg_angle),
                        towerData.base_center[1] + r*math.cos(leg_angle),
                        altitude]
            # apply tilt
            tempLegCoord = np.array([x,y,z])
            tempLegCoord = ((tempLegCoord-baseCenter) *Rx(math.radians(towerData.tower_tilt_y)) *Ry(-math.radians(towerData.tower_tilt_x)))
            tempLegCoord = tempLegCoord.tolist()
            
            leg_coords.append(tempLegCoord[0])
            # break section loop
    return leg_coords

def angleBetweenLines(lineA,lineB):
    vectorA = lineA[1] - lineA[0]
    vectorB = lineB[1] - lineB[0]

    dot_product = np.dot(vectorA,vectorB)

    magnitudeA = np.linalg.norm(vectorA)
    magnitudeB = np.linalg.norm(vectorB)

    cosAngle = dot_product/(magnitudeA * magnitudeB)

    angleRadians = np.arccos(np.clip(cosAngle, -1.0, 1.0))

    # Convert angle to degrees
    angleDegrees = np.degrees(angleRadians)

    return angleDegrees

def angle_with_axis(vector,unit_axis):


    # Normalize the input vector
    normalized_vector = vector / np.linalg.norm(vector)

    # Calculate the dot product between the normalized vector and the unit z-axis vector
    dot_product = np.dot(normalized_vector, unit_axis)

    # Calculate the angle in radians
    angle_radians = np.arccos(dot_product)

    # Calculate the cross product to determine the direction
    cross_product = np.cross(normalized_vector, unit_axis)
    if np.dot(cross_product, [0, -1, 0]) < 0:
        angle_radians = -angle_radians

    # Convert the angle to degrees
    angle_degrees = np.degrees(angle_radians)

    return angle_degrees

def angle_between_vectors(v1, v2):
    # Dot product and magnitudes
    dot_product = np.dot(v1, v2)
    magnitude_v1 = np.linalg.norm(v1)
    magnitude_v2 = np.linalg.norm(v2)

    # Cosine of the angle and convert to degrees
    cos_theta = dot_product / (magnitude_v1 * magnitude_v2)
    cos_theta = np.clip(cos_theta, -1.0, 1.0)  # Ensure values are in the valid range [-1, 1]
    angle_radians = np.arccos(cos_theta)
    angle_degrees = np.degrees(angle_radians)

    return angle_degrees


def angle_with_y_axis(start_point, end_point):
    # Convert the input points to numpy arrays
    start_point = np.array(start_point)
    end_point = np.array(end_point)

    # Calculate the direction vector of the line
    direction_vector = end_point - start_point

    # Extract the y-component of the direction vector
    v_y =  direction_vector[1]

    # Calculate the magnitude of the direction vector
    magnitude_v = np.linalg.norm(direction_vector)

    # Calculate the angle in radians
    angle_radians = np.arccos(v_y / magnitude_v)

    # Convert the angle to degrees
    angle_degrees = np.degrees(angle_radians)

    return angle_degrees


""" -----------------------------------
    Calculate straight line eq  -->  x = mz +b
    ----------------------------------- """
def calculateLineInclinationAngle(pointA,pointB):
    [x0,z0] = pointA
    [x1,z1] = pointB
    #[(x0,z0),(x1,z1)] = line
    if z1 == z0:                                                                
        # avoid div by 0
        m = 9999
    else:
        m = (x1-x0)/(z1-z0)
    b   = x0-z0*m

    angle_radians = math.atan(m)

    # Convert the angle to degrees
    angle_degrees = np.degrees(angle_radians)

    return angle_degrees

""" -----------------------------------
    Calculate azimuth for a line
    ----------------------------------- """
def calcLineAzimuth(line,center):
    xc,yc = center[0],center[1]
    [x0,y0] = line[0]
    [x1,y1] = line[1]
    # Calc azimuth
    m,b = straightLineEq([(x0,y0),(x1,y1)])                                         
    # y = mx + b
    theta = math.atan(m)                                                            
    # angle of the pipe relative to x axis
    if -math.pi/4 < theta <= math.pi/4:
        if (y0+y1)/2 >= yc:
            az = - theta
        else:
            az = math.pi - theta
    else:
        if (x0+x1)/2 >= xc:
            az = math.pi - ((theta+math.pi)%math.pi)
        else:
            az = - ((theta+math.pi)%math.pi)
    
    # Convert the angle to degrees
    angle_degrees = np.degrees(az)

    return angle_degrees

""" -----------------------------------
    Calculate straight line eq  -->  y = mx +b
    ----------------------------------- """
def straightLineEq(line):
    [(x0,y0),(x1,y1)] = line
    if x1 == x0:                                                                # avoid div by 0
        m = 9999
    else:
        m = (y1-y0)/(x1-x0)
    b   = y0-x0*m
    return [m,b]

def convertInchToFeets(val):
    try:
        if(val == '-'):
            return 0
        return float(val) * inchToFeetConversionFactor
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0
    
def get_utm_zone(longitude):
    zone = int((longitude + 180) / 6) + 1
    hemisphere = 'N' if 0 <= longitude < 180 else 'S'
    return zone, hemisphere

def get_utm_coordinates(latitude, longitude, zone, hemisphere):
    utm_crs = Proj(proj='utm', zone=zone, hemisphere=hemisphere, ellps='WGS84')
    utm_easting, utm_northing = utm_crs(longitude, latitude)
    return utm_easting, utm_northing


def checkIsStringOrArray(value):
    if isinstance(value, str):
        return "string"
    elif isinstance(value, (list, tuple)):
        return "array"
    else:
        return None
    

def get_numbers_after_decimal(value):
    # Use regular expression to find numbers after the decimal point
    value = str(value)
    numbers_after_decimal = re.findall(r'\.\d+', value)
    # Remove the leading decimal point
    numbers_after_decimal = [num[1:] for num in numbers_after_decimal]
    return numbers_after_decimal


def convertMilimetersToFeets(val):
    if(val == '-' or val == ''):
        return 0
    return float(val) * milimeterstoFeetConversionFactor


def convertMilimetersToInch(mm):
    if(mm == '-' or mm == ''):
        return 0
    return round(float(mm) / milimeterstoInchConversionFactor, 2)


def rotate_point_2d(point, angle):
    # Convert angle to radians
    theta = np.radians(angle)
    
    # Define the 2D rotation matrix
    rotation_matrix = np.array([
        [np.cos(theta), -np.sin(theta)],
        [np.sin(theta), np.cos(theta)]
    ])
    
    # Convert the point to a numpy array
    point = np.array(point)
    
    # Apply the rotation matrix to the point
    rotated_point = np.dot(rotation_matrix, point)
    new_point_int = [float(np.round(coord, 3)) for coord in rotated_point]
    
    return new_point_int

def get_position_by_tilt_roll(utm,height,tilt,roll):

    startNode = np.array([[0,0,height/2]])*Rx(math.radians(tilt))*Ry(math.radians(roll)) + utm
    endNode = np.array([[0,0,-height/2]])*Rx(math.radians(tilt))*Ry(math.radians(roll)) + utm

    return startNode.tolist()[0],endNode.tolist()[0]


def safe_float(val, default=0.0):
    try:
        return float(val)
    except (TypeError, ValueError):
        return default
    
class Positions(Enum):
    CENTERED = 1
    TOP = 2
    BOTTOM = 3
    STACKED = 4
    LEFT_RIGHT = 5
    COMPOSITE = 6
    INNER = 7
    OUTER = 8
    LEFT = 9
    RIGHT = 10
    MIDDLE = 11
    FRONT = 12
    BACK = 13

def findRadiusAtAltitude(towerData, altitude):
    """ find the radius of the tower at a specific altitude """
    altitude += towerData.base_altitude
    if len(towerData.tower_vertical_segments) > 0:
        for section in towerData.tower_vertical_segments:
            if round(section['altitude_bottom']) <= round(altitude) <= round(section['altitude_top']):
                m,b = straightLineEq([(section['width_bottom'],section['altitude_bottom']),(section['top_width'],section['altitude_top'])])
                return ((altitude-b)/m)/2
    else:
        m,b = straightLineEq([(towerData.base_width,towerData.base_altitude),(towerData.top_width,towerData.top_altitude)])
        return (altitude-b)/m

def is_point_inside_polygon(node, polygon):
    x = node[0]
    y = node[1]
    num = len(polygon)
    inside = False

    p1x, p1y = polygon[0][:2]
    for i in range(num + 1):
        p2x, p2y = polygon[i % num][:2]
        if min(p1y, p2y) < y <= max(p1y, p2y) and x <= max(p1x, p2x):
            if p1y != p2y:
                xinters = (y - p1y) * (p2x - p1x) / (p2y - p1y) + p1x
            if p1x == p2x or x <= xinters:
                inside = not inside
        p1x, p1y = p2x, p2y

    return inside

def applyTiltRollNode(node, tiltX, tiltY):
    x = node[0]
    y = node[1]
    z = node[2]
    origin = {"x":0,"y":0,"z":0}
 
    x -= origin['x']
    y -= origin['y']
    z -= origin['z']

    tilt = math.radians(tiltX) # around X-axis
    roll = math.radians(tiltY * -1) # around Z-axis

    #  Step 1: Tilt (X-axis rotation)
    y1 = y * math.cos(tilt) - z * math.sin(tilt)
    z1 = y * math.sin(tilt) + z * math.cos(tilt)
    x1 = x
 
    #  Step 2: Roll (Z-axis rotation)
    x2 = x1 * math.cos(roll) - y1 * math.sin(roll)
    y2 = x1 * math.sin(roll) + y1 * math.cos(roll)
    z2 = z1
 
    #  Move point back
    x2 += origin['x']
    y2 += origin['y']
    z2 += origin['z']

    return { "x": round(float(x2),3), "y": round(float(y2),3), "z": round(float(z2),3) }
 
def findWithTolerance(data, elevation, tolerance=0.1):
    elevation = float(elevation or 0)
    return next(
        (obj.get("operator") for obj in data if abs(float(obj["radCenterElevationImperial"] or 0) - elevation) <= tolerance),
        "-"
    )

def convertInchToMM(inches: float) -> float:
    try:
        if(inches == '-'):
            return 0
        return inches * 25.4
    except ValueError as e:
        data = {'status': 'error',
        'log': ('({}) '+ ErrorProcessingContent)}
        data['data'] = e
        logger.exception(ErrorProcessingContent, extra={"response": data})
        return 0